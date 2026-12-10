/* ============================================================
 * CloudBase data layer: PostgreSQL via app.rdb() + cloud storage.
 * This adapter keeps the same API as the legacy Supabase DB layer.
 * ============================================================ */

const CloudBaseDB = {
  async open() {
    if (!Auth.configured()) {
      throw this._error('腾讯云开发尚未配置', 'CONFIG_REQUIRED');
    }
    await Auth.ensureSession();
  },

  app() {
    return Auth.cloudbaseApp();
  },

  rdb() {
    return this.app().rdb();
  },

  async getAll(store) {
    if (store === 'photos') {
      const rows = await this._selectAll('photos');
      const photos = [];
      for (const row of rows) {
        const blob = await this._downloadPhoto(row.storage_path);
        photos.push(this._photoFromRow(row, blob));
      }
      return photos;
    }
    const rows = await this._selectAll(store);
    return rows.map(row => store === 'units' ? this._unitFromRow(row) : this._defectFromRow(row));
  },

  async get(store, id) {
    const table = store === 'photos' ? 'photos' : store;
    const { data, error } = await this.rdb().from(table).select('*').eq('id', id).limit(1);
    if (error) throw this._queryError(error);
    const row = Array.isArray(data) ? data[0] : null;
    if (!row) return null;
    if (store === 'photos') {
      const blob = await this._downloadPhoto(row.storage_path);
      return this._photoFromRow(row, blob);
    }
    return store === 'units' ? this._unitFromRow(row) : this._defectFromRow(row);
  },

  async put(store, obj) {
    if (store === 'photos') return this._putPhoto(obj);
    const row = store === 'units' ? this._unitToRow(obj) : this._defectToRow(obj);
    const { error } = await this.rdb().from(store).upsert(row, { onConflict: 'id' });
    if (error) throw this._queryError(error);
    return obj;
  },

  async putMany(store, objects) {
    if (!Array.isArray(objects) || objects.length === 0) return [];
    if (store === 'photos') {
      for (const photo of objects) await this._putPhoto(photo);
      return objects;
    }
    const rows = objects.map(obj => store === 'units' ? this._unitToRow(obj) : this._defectToRow(obj));
    const { error } = await this.rdb().from(store).upsert(rows, { onConflict: 'id' });
    if (error) throw this._queryError(error);
    return objects;
  },

  async del(store, id) {
    if (store === 'photos') {
      const row = await this.get('photos', id);
      if (row?.storagePath) await this._removePhotoFile(row.storagePath);
    }
    const { error } = await this.rdb().from(store).delete().eq('id', id);
    if (error) throw this._queryError(error);
  },

  async getByUnit(unitId) {
    const { data, error } = await this.rdb().from('defects').select('*').eq('unit_id', unitId);
    if (error) throw this._queryError(error);
    return (data || []).map(row => this._defectFromRow(row));
  },

  async getCableRoutes() {
    const { data, error } = await this.rdb().from('cable_routes').select('*').order('created_at', 'asc');
    if (error) throw this._queryError(error);
    return (data || []).map(row => this._cableRouteFromRow(row));
  },

  async putCableRoute(route) {
    const { error } = await this.rdb()
      .from('cable_routes')
      .upsert(this._cableRouteToRow(route), { onConflict: 'id' });
    if (error) throw this._queryError(error);
    return route;
  },

  async delCableRoute(id) {
    const { error } = await this.rdb().from('cable_routes').delete().eq('id', id);
    if (error) throw this._queryError(error);
  },

  async clearAll() {
    const photos = await this._selectAll('photos');
    for (const row of photos) await this._removePhotoFile(row.storage_path);
    for (const table of ['cable_routes', 'photos', 'defects', 'units']) {
      const rows = await this._selectAll(table);
      for (const row of rows) {
        const { error } = await this.rdb().from(table).delete().eq('id', row.id);
        if (error) throw this._queryError(error);
      }
    }
  },

  async exportJSON() {
    const [units, defects, photos, cableRoutes] = await Promise.all([
      this.getAll('units'), this.getAll('defects'), this.getAll('photos'), this.getCableRoutes()
    ]);
    const photosB64 = [];
    for (const photo of photos) {
      photosB64.push({
        id: photo.id,
        defectId: photo.defectId,
        name: photo.name,
        data: await this._blobToB64(photo.blob)
      });
    }
    return {
      version: DB_VER,
      provider: 'cloudbase',
      exportedAt: new Date().toISOString(),
      units,
      defects,
      photos: photosB64,
      cableRoutes
    };
  },

  async importJSON(data) {
    if (!data || !Array.isArray(data.units)) throw new Error('备份文件格式不正确');
    await this.clearAll();

    const unitIds = new Map();
    for (const unit of data.units) {
      const id = this._uuid(unit.id);
      unitIds.set(unit.id, id);
      await this.put('units', { ...unit, id });
    }

    for (const route of (data.cableRoutes || [])) {
      await this.putCableRoute({
        ...route,
        id: this._uuid(route.id),
        fromUnitId: unitIds.get(route.fromUnitId) || null,
        toUnitId: unitIds.get(route.toUnitId) || null
      });
    }

    const defectIds = new Map();
    const photoIds = new Map();
    for (const photo of (data.photos || [])) photoIds.set(photo.id, this._uuid(photo.id));

    for (const defect of (data.defects || [])) {
      const id = this._uuid(defect.id);
      defectIds.set(defect.id, id);
      await this.put('defects', {
        ...defect,
        id,
        unitId: unitIds.get(defect.unitId) || this._uuid(defect.unitId),
        photos: (defect.photos || []).map(photoId => photoIds.get(photoId) || this._uuid(photoId))
      });
    }

    for (const photo of (data.photos || [])) {
      await this.put('photos', {
        id: photoIds.get(photo.id),
        defectId: defectIds.get(photo.defectId) || this._uuid(photo.defectId),
        name: photo.name,
        blob: this._b64ToBlob(photo.data)
      });
    }
  },

  async _selectAll(table) {
    const { data, error } = await this.rdb().from(table).select('*').limit(1000);
    if (error) throw this._queryError(error);
    return data || [];
  },

  async _putPhoto(photo) {
    if (!(photo.blob instanceof Blob)) throw this._error('照片数据无效', 'INVALID_PHOTO');
    const id = this._uuid(photo.id);
    const extension = this._extension(photo.blob.type);
    const storagePath = `${photo.defectId}/${id}${extension}`;
    const bucket = this.app().storage.from(Auth.config().photoBucket);
    const upload = await bucket.upload(storagePath, photo.blob, {
      contentType: photo.blob.type || 'application/octet-stream',
      upsert: true
    });
    if (upload.error) throw this._queryError(upload.error, '照片上传失败：');
    const { error } = await this.rdb().from('photos').upsert({
      id,
      defect_id: photo.defectId,
      name: photo.name || '',
      storage_path: storagePath,
      mime: photo.blob.type || 'image/jpeg',
      size: photo.blob.size || 0
    }, { onConflict: 'id' });
    if (error) throw this._queryError(error, '照片信息保存失败：');
    return { id, defectId: photo.defectId, name: photo.name || '', blob: photo.blob };
  },

  async _downloadPhoto(storagePath) {
    if (!storagePath) return null;
    const bucket = this.app().storage.from(Auth.config().photoBucket);
    const result = await bucket.download(storagePath);
    if (result.error) throw this._queryError(result.error, '照片下载失败：');
    return result.data;
  },

  async _removePhotoFile(storagePath) {
    if (!storagePath) return;
    const bucket = this.app().storage.from(Auth.config().photoBucket);
    const result = await bucket.remove([storagePath]);
    if (result.error) throw this._queryError(result.error, '照片删除失败：');
  },

  _queryError(error, prefix = '') {
    return this._error(
      `${prefix}${error?.message || error?.msg || error?.code || '云端请求失败'}`,
      error?.code || 'CLOUD_REQUEST_FAILED'
    );
  },

  _unitFromRow(row) { return CloudDB._unitFromRow(row); },
  _unitToRow(unit) { return CloudDB._unitToRow.call(CloudDB, unit); },
  _defectFromRow(row) { return CloudDB._defectFromRow(row); },
  _defectToRow(defect) { return CloudDB._defectToRow.call(CloudDB, defect); },
  _photoFromRow(row, blob) { return CloudDB._photoFromRow(row, blob); },
  _cableRouteFromRow(row) { return CloudDB._cableRouteFromRow(row); },
  _cableRouteToRow(route) { return CloudDB._cableRouteToRow.call(CloudDB, route); },
  _blobToB64(blob) { return CloudDB._blobToB64.call(CloudDB, blob); },
  _b64ToBlob(dataUrl) { return CloudDB._b64ToBlob.call(CloudDB, dataUrl); },
  _extension(type) { return CloudDB._extension.call(CloudDB, type); },
  _uuid(value) { return CloudDB._uuid.call(CloudDB, value); },
  _error(message, code) { return CloudDB._error.call(CloudDB, message, code); }
};

if (!window.DEMO_MODE && window.CLOUD_CONFIG?.provider === 'cloudbase') DB = CloudBaseDB;
