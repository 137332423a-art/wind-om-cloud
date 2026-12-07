/* ============================================================
 * 设备地图：腾讯位置服务 + 浏览器 GPS + 地埋电缆轨迹
 * 坐标统一存储为 GCJ-02，供腾讯地图直接显示。
 * ============================================================ */

const DeviceMap = {
  map: null,
  scriptPromise: null,
  markerLayer: null,
  routeLayer: null,
  tempLayer: null,
  currentMarkerLayer: null,
  accuracyLayer: null,
  labelLayer: null,
  routes: [],
  currentLocation: null,
  cableHiddenByUser: false,
  recording: null,
  watchId: null,
  bound: false,
  savedInteraction: null,
  locationStorageKey: 'wind-om-current-location-v1',

  key() {
    return String(window.CLOUD_CONFIG?.tencentMapKey || '').trim();
  },

  async init() {
    if (!this.key()) {
      this.setStatus('未配置腾讯地图 Key');
      return;
    }
    if (!this.map) {
      this.loadStoredLocation();
      await this.loadScript();
      this.createMap();
      this.bindUI();
    }
    await this.loadRoutes();
    this.applyPermissions();
    this.render();
    this.renderCurrentLocation();
    this.autoRefreshLocation();
    setTimeout(() => this.map?.resize?.(), 80);
  },

  loadScript() {
    if (window.TMap) return Promise.resolve();
    if (this.scriptPromise) return this.scriptPromise;
    this.scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `https://map.qq.com/api/gljs?v=1.exp&key=${encodeURIComponent(this.key())}`;
      script.async = true;
      script.onload = () => window.TMap ? resolve() : reject(new Error('腾讯地图加载失败'));
      script.onerror = () => reject(new Error('腾讯地图脚本加载失败'));
      document.head.appendChild(script);
    });
    return this.scriptPromise;
  },

  createMap() {
    const center = this.defaultCenter();
    this.map = new TMap.Map(document.getElementById('deviceMap'), {
      center: new TMap.LatLng(center.lat, center.lng),
      zoom: 14,
      viewMode: '2D'
    });
    ['zoom_changed', 'idle'].forEach(eventName => {
      this.map.on(eventName, () => {
        this.updateZoomLabels();
        this.renderRoutes();
        this.updateCableToggle();
      });
    });
    this.setStatus('地图已加载，可点击“定位我”');
  },

  defaultCenter() {
    if (this.currentLocation) {
      return { lat: this.currentLocation.lat, lng: this.currentLocation.lng };
    }
    const located = this.locatedUnits();
    if (located.length) {
      return {
        lat: located.reduce((sum, unit) => sum + unit.latitude, 0) / located.length,
        lng: located.reduce((sum, unit) => sum + unit.longitude, 0) / located.length
      };
    }
    return { lat: 41.8057, lng: 123.4315 };
  },

  bindUI() {
    if (this.bound) return;
    this.bound = true;
    document.getElementById('mapLocateBtn').onclick = () => this.locateMe();
    document.getElementById('mapAddLocationBtn').onclick = () => this.openAddLocation();
    document.getElementById('mapRecordCableBtn').onclick = () => {
      if (this.recording) this.finishCableRecording();
      else this.openCableModal();
    };
    document.getElementById('mapToggleCableBtn').onclick = () => {
      this.cableHiddenByUser = !this.cableHiddenByUser;
      this.renderRoutes();
      this.updateCableToggle();
    };
    document.getElementById('mapDeleteDeviceBtn').onclick = () => this.openDeleteDevice();
  },

  applyPermissions() {
    document.getElementById('mapAddLocationBtn')?.classList.remove('hidden');
    document.getElementById('mapRecordCableBtn')?.classList.remove('hidden');
    this.updateCableToggle();
    document.getElementById('mapDeleteDeviceBtn')?.classList.toggle('hidden', !App.isAdmin());
  },

  updateCableToggle() {
    const button = document.getElementById('mapToggleCableBtn');
    if (!button) return;
    const zoom = Number(this.map?.getZoom?.()) || 0;
    button.classList.toggle('hidden', !this.routes.length || zoom < 16);
    button.textContent = this.cableHiddenByUser ? '显示电缆' : '隐藏电缆';
  },

  suspendInteraction() {
    if (!this.map || this.savedInteraction) return;
    this.savedInteraction = {
      draggable: this.map.getDraggable(),
      scrollable: this.map.getScrollable(),
      doubleClickZoom: this.map.getDoubleClickZoom(),
      touchZoomable: this.map.getTouchZoomable(),
      rotatable: this.map.getRotatable(),
      pitchable: this.map.getPitchable()
    };
    this.map.setDraggable(false);
    this.map.setScrollable(false);
    this.map.setDoubleClickZoom(false);
    this.map.setTouchZoomable(false);
    this.map.setRotatable(false);
    this.map.setPitchable(false);
    document.body.classList.add('map-modal-open');
  },

  resumeInteraction() {
    document.body.classList.remove('map-modal-open');
    if (!this.map || !this.savedInteraction) return;
    const saved = this.savedInteraction;
    this.savedInteraction = null;
    this.map.setDraggable(saved.draggable);
    this.map.setScrollable(saved.scrollable);
    this.map.setDoubleClickZoom(saved.doubleClickZoom);
    this.map.setTouchZoomable(saved.touchZoomable);
    this.map.setRotatable(saved.rotatable);
    this.map.setPitchable(saved.pitchable);
  },

  loadStoredLocation() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.locationStorageKey) || 'null');
      if (saved && Number.isFinite(Number(saved.lat)) && Number.isFinite(Number(saved.lng))) {
        this.currentLocation = {
          lat: Number(saved.lat),
          lng: Number(saved.lng),
          accuracy: Number(saved.accuracy || 0),
          timestamp: saved.timestamp || ''
        };
      }
    } catch (error) {
      console.warn('读取上次位置失败', error);
    }
  },

  saveStoredLocation() {
    try {
      localStorage.setItem(this.locationStorageKey, JSON.stringify(this.currentLocation));
    } catch (error) {
      console.warn('保存当前位置失败', error);
    }
  },

  autoRefreshLocation() {
    if (!navigator.permissions?.query) return;
    navigator.permissions.query({ name: 'geolocation' })
      .then(permission => {
        if (permission.state === 'granted') return this.locateMe({ automatic: true });
      })
      .catch(() => {});
  },

  renderCurrentLocation() {
    if (!this.map || !window.TMap) return;
    const location = this.currentLocation;
    if (!location) {
      this.currentMarkerLayer?.setGeometries([]);
      this.accuracyLayer?.setGeometries([]);
      return;
    }

    const markerGeometries = [{
      id: 'current-location',
      styleId: 'me',
      position: new TMap.LatLng(location.lat, location.lng)
    }];
    if (!this.currentMarkerLayer) {
      this.currentMarkerLayer = new TMap.MultiMarker({
        map: this.map,
        styles: { me: this.markerStyle('我', '#1976d2') },
        geometries: markerGeometries
      });
    } else {
      this.currentMarkerLayer.setGeometries(markerGeometries);
    }

    const accuracy = Math.max(Number(location.accuracy) || 0, 5);
    const circleGeometries = [{
      id: 'current-accuracy',
      styleId: 'accuracy',
      center: new TMap.LatLng(location.lat, location.lng),
      radius: accuracy
    }];
    if (!this.accuracyLayer) {
      this.accuracyLayer = new TMap.MultiCircle({
        map: this.map,
        styles: {
          accuracy: new TMap.CircleStyle({
            color: 'rgba(25, 118, 210, 0.14)',
            showBorder: true,
            borderColor: 'rgba(25, 118, 210, 0.62)',
            borderWidth: 1
          })
        },
        geometries: circleGeometries
      });
    } else {
      this.accuracyLayer.setGeometries(circleGeometries);
    }
    this.updateLocationStatus();
  },

  updateLocationStatus() {
    if (!this.currentLocation || this.recording) return;
    const accuracy = Math.round(Number(this.currentLocation.accuracy) || 0);
    const age = this.relativeTime(this.currentLocation.timestamp);
    const nearest = this.nearestUnit(this.currentLocation);
    const nearestText = nearest
      ? ` · 最近 ${nearest.unit.name} ${this.formatDistance(nearest.distance)}`
      : '';
    this.setStatus(`当前位置 ±${accuracy} 米${age ? ` · ${age}` : ''}${nearestText}`);
  },

  nearestUnit(point) {
    let best = null;
    for (const unit of this.locatedUnits()) {
      const distance = this.distanceMeters(point, {
        lat: Number(unit.latitude),
        lng: Number(unit.longitude)
      });
      if (!best || distance < best.distance) best = { unit, distance };
    }
    return best;
  },

  relativeTime(timestamp) {
    const time = Date.parse(timestamp || '');
    if (!Number.isFinite(time)) return '';
    const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
    if (minutes < 1) return '刚刚定位';
    if (minutes < 60) return `${minutes} 分钟前定位`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} 小时前定位`;
    return `${Math.floor(hours / 24)} 天前定位`;
  },

  formatDistance(meters) {
    if (!Number.isFinite(Number(meters))) return '未知距离';
    const value = Number(meters);
    if (value < 1000) return `${Math.round(value)} 米`;
    return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)} 公里`;
  },

  locatedUnits() {
    const hasCoordinate = value => value !== null && value !== undefined && value !== '' &&
      Number.isFinite(Number(value));
    return App.units.filter(unit =>
      hasCoordinate(unit.latitude) && hasCoordinate(unit.longitude)
    );
  },

  markerStyle(letter, color) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="46" viewBox="0 0 38 46">
      <path d="M19 45C19 45 36 27.5 36 17.5C36 7.8 28.4 1 19 1S2 7.8 2 17.5C2 27.5 19 45 19 45Z"
        fill="${color}" stroke="white" stroke-width="2"/>
      <circle cx="19" cy="17" r="11" fill="rgba(255,255,255,.94)"/>
      <text x="19" y="22" text-anchor="middle" font-size="13" font-weight="700"
        font-family="Microsoft YaHei, sans-serif" fill="${color}">${letter}</text>
    </svg>`;
    return new TMap.MarkerStyle({
      width: 38,
      height: 46,
      anchor: { x: 19, y: 45 },
      src: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
    });
  },

  markerStyles() {
    return {
      turbine: this.markerStyle('风', '#1565c0'),
      transformer: this.markerStyle('变', '#ef6c00'),
      tower: this.markerStyle('塔', '#6a1b9a'),
      other: this.markerStyle('设', '#546e7a')
    };
  },

  render() {
    if (!this.map || !window.TMap) return;
    const units = this.locatedUnits();
    const geometries = units.map(unit => ({
      id: unit.id,
      styleId: ['turbine', 'transformer', 'tower'].includes(unit.type) ? unit.type : 'other',
      position: new TMap.LatLng(Number(unit.latitude), Number(unit.longitude))
    }));
    if (!this.markerLayer) {
      this.markerLayer = new TMap.MultiMarker({
        map: this.map,
        styles: this.markerStyles(),
        geometries
      });
      this.markerLayer.on('click', event => {
        const unit = App.units.find(item => item.id === event.geometry?.id);
        if (unit) this.showUnit(unit);
      });
    } else {
      this.markerLayer.setGeometries(geometries);
    }
    this.updateZoomLabels();
    this.renderRoutes();
    const summary = document.getElementById('mapSummary');
    if (summary) summary.textContent = `已定位 ${units.length} / ${App.units.length} 台设备 · 电缆 ${this.routes.length} 段`;
  },

  updateZoomLabels() {
    if (!this.map || !window.TMap) return;
    const zoom = Number(this.map.getZoom()) || 0;
    const geometries = zoom >= 16
      ? this.locatedUnits().map(unit => ({
          id: unit.id,
          styleId: 'deviceName',
          position: new TMap.LatLng(Number(unit.latitude), Number(unit.longitude)),
          content: String(unit.name || '')
        }))
      : [];
    if (!this.labelLayer) {
      this.labelLayer = new TMap.MultiLabel({
        map: this.map,
        styles: {
          deviceName: new TMap.LabelStyle({
            color: '#17324a',
            size: 12,
            offset: { x: 0, y: -48 },
            alignment: 'center',
            verticalAlignment: 'bottom',
            backgroundColor: 'rgba(255,255,255,0.94)',
            borderColor: '#b8c8d6',
            borderWidth: 1,
            padding: '3px 6px'
          })
        },
        geometries
      });
      this.labelLayer.on('click', event => {
        const unit = App.units.find(item => item.id === event.geometry?.id);
        if (unit) this.showUnit(unit);
      });
    } else {
      this.labelLayer.setGeometries(geometries);
    }
  },

  async loadRoutes() {
    try {
      this.routes = await DB.getCableRoutes();
    } catch (error) {
      console.error('加载电缆路线失败', error);
      this.routes = [];
    }
  },

  renderRoutes() {
    if (!this.map || !window.TMap) return;
    const zoom = Number(this.map.getZoom()) || 0;
    const showRoutes = zoom >= 16 && !this.cableHiddenByUser;
    const geometries = (showRoutes ? this.routes : [])
      .filter(route => Array.isArray(route.path) && route.path.length > 1)
      .map(route => ({
        id: route.id,
        styleId: 'cable',
        paths: route.path.map(point => new TMap.LatLng(point.lat, point.lng))
      }));
    if (!this.routeLayer) {
      this.routeLayer = new TMap.MultiPolyline({
        map: this.map,
        styles: {
          cable: new TMap.PolylineStyle({
            color: '#ffb300',
            width: 6,
            borderWidth: 2,
            borderColor: '#ffffff',
            lineCap: 'round'
          })
        },
        geometries
      });
      this.routeLayer.on('click', event => {
        const route = this.routes.find(item => item.id === event.geometry?.id);
        if (!route) return;
        const deleteButton = App.isAdmin()
          ? '<button class="btn danger" id="mapDeleteCable">删除电缆</button>'
          : '';
        App.modal(`<h3>地埋电缆走向</h3>
          <p><b>${this.escape(route.name)}</b></p>
          <div class="dc-meta"><span>长度约 ${(route.lengthM / 1000).toFixed(2)} km</span><span>轨迹点 ${route.path.length} 个</span></div>
          <div class="modal-actions">${deleteButton}<button class="btn" onclick="App.closeModal()">关闭</button></div>`);
        const deleteCable = document.getElementById('mapDeleteCable');
        if (deleteCable) {
          deleteCable.onclick = async () => {
            if (!confirm(`确定删除电缆路线“${route.name}”？`)) return;
            deleteCable.disabled = true;
            try {
              await DB.delCableRoute(route.id);
              this.routes = this.routes.filter(item => item.id !== route.id);
              App.closeModal();
              this.render();
              this.updateCableToggle();
              this.setStatus('电缆路线已删除');
            } catch (error) {
              deleteCable.disabled = false;
              alert(`删除失败：${error.message || '云端请求失败'}`);
            }
          };
        }
      });
    } else {
      this.routeLayer.setGeometries(geometries);
    }
  },

  setStatus(text) {
    const element = document.getElementById('mapStatus');
    if (element) element.textContent = text;
  },

  getCurrentPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('当前浏览器不支持定位'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        resolve,
        reject,
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
      );
    });
  },

  wgs84ToGcj02(lat, lng) {
    const outOfChina = (latitude, longitude) =>
      longitude < 72.004 || longitude > 137.8347 || latitude < 0.8293 || latitude > 55.8271;
    if (outOfChina(lat, lng)) return { lat, lng };
    const a = 6378245.0;
    const ee = 0.00669342162296594323;
    const transformLat = (x, y) => {
      let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
      ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
      ret += (20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin(y / 3.0 * Math.PI)) * 2.0 / 3.0;
      ret += (160.0 * Math.sin(y / 12.0 * Math.PI) + 320.0 * Math.sin(y * Math.PI / 30.0)) * 2.0 / 3.0;
      return ret;
    };
    const transformLng = (x, y) => {
      let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
      ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
      ret += (20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin(x / 3.0 * Math.PI)) * 2.0 / 3.0;
      ret += (150.0 * Math.sin(x / 12.0 * Math.PI) + 300.0 * Math.sin(x / 30.0 * Math.PI)) * 2.0 / 3.0;
      return ret;
    };
    let dLat = transformLat(lng - 105.0, lat - 35.0);
    let dLng = transformLng(lng - 105.0, lat - 35.0);
    const radLat = lat / 180.0 * Math.PI;
    let magic = Math.sin(radLat);
    magic = 1 - ee * magic * magic;
    const sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sqrtMagic) * Math.PI);
    dLng = (dLng * 180.0) / (a / sqrtMagic * Math.cos(radLat) * Math.PI);
    return { lat: lat + dLat, lng: lng + dLng };
  },

  async locateMe(options = {}) {
    this.setStatus('正在获取高精度定位...');
    try {
      const position = await this.getCurrentPosition();
      const point = this.wgs84ToGcj02(position.coords.latitude, position.coords.longitude);
      this.currentLocation = {
        lat: point.lat,
        lng: point.lng,
        accuracy: Number(position.coords.accuracy) || 0,
        timestamp: new Date().toISOString()
      };
      this.saveStoredLocation();
      this.map.setCenter(new TMap.LatLng(point.lat, point.lng));
      this.map.setZoom(17);
      this.renderCurrentLocation();
      return { point, accuracy: position.coords.accuracy };
    } catch (error) {
      if (!options.automatic) this.setStatus('定位失败，请检查浏览器定位权限');
      if (this.currentLocation) this.updateLocationStatus();
      throw error;
    }
  },

  async openAddLocation() {
    try {
      const location = await this.locateMe();
      this.showLocationModal(location);
    } catch (error) {
      alert(error.message || '无法获取当前位置');
    }
  },

  openDeleteDevice() {
    if (!App.isAdmin()) return;
    if (!App.units.length) {
      alert('当前没有可删除的设备');
      return;
    }
    App.modal(`<h3>删除设备</h3>
      <div class="m-field"><label>设备类型</label>
        <select id="mapDeleteType">
          <option value="">全部类型</option>
          <option value="turbine">风机</option>
          <option value="transformer">箱变</option>
          <option value="tower">终端塔</option>
        </select>
      </div>
      <div class="m-field"><label>搜索设备</label><input id="mapDeleteSearch" placeholder="输入编号或名称"></div>
      <div class="m-field"><label>选择设备</label><select id="mapDeleteUnit"></select></div>
      <div class="modal-actions"><button class="btn" id="mapDeleteCancel">取消</button><button class="btn danger" id="mapDeleteConfirm">删除设备</button></div>`);
    const type = document.getElementById('mapDeleteType');
    const search = document.getElementById('mapDeleteSearch');
    const unitSelect = document.getElementById('mapDeleteUnit');
    const fill = () => {
      const query = search.value.trim().replace(/^#+/, '').toLowerCase();
      const units = App.units
        .filter(unit => !type.value || unit.type === type.value)
        .filter(unit => !query || String(unit.name).toLowerCase().includes(query))
        .sort(compareUnitNames);
      unitSelect.innerHTML = units.map(unit =>
        `<option value="${unit.id}">${this.escape(unit.name)}（${this.escape(DEVICE_TYPES[unit.type]?.name || unit.type)}）</option>`
      ).join('') || '<option value="">无匹配设备</option>';
    };
    type.onchange = fill;
    search.oninput = fill;
    fill();
    document.getElementById('mapDeleteCancel').onclick = () => App.closeModal();
    document.getElementById('mapDeleteConfirm').onclick = () => {
      const id = unitSelect.value;
      const unit = App.units.find(item => item.id === id);
      if (!unit) return alert('请选择设备');
      App.closeModal();
      App.confirmDeleteUnit(unit.id);
    };
  },

  showLocationModal(location) {
    App.modal(`<h3>添加设备位置</h3>
      <p class="dc-meta">GPS 精度约 ±${Math.round(location.accuracy)} 米，可手动微调经纬度。</p>
      <div class="m-field"><label>设备类型</label>
        <select id="mapLocType">
          <option value="turbine">风机</option>
          <option value="transformer">箱变</option>
          <option value="tower">终端塔</option>
        </select>
      </div>
      <div class="m-field"><label>搜索编号</label><input id="mapLocSearch" placeholder="输入 68、#68 或名称"></div>
      <div class="m-field"><label>选择设备</label><select id="mapLocUnit"></select></div>
      <div class="m-field hidden" id="mapNewTowerWrap"><label>新终端塔名称</label><input id="mapNewTowerName" placeholder="例如 #T01终端塔"></div>
      <div class="form-row-2col">
        <div><label>GCJ-02 纬度</label><input id="mapLocLat" type="number" step="0.000001" value="${location.point.lat.toFixed(6)}"></div>
        <div><label>GCJ-02 经度</label><input id="mapLocLng" type="number" step="0.000001" value="${location.point.lng.toFixed(6)}"></div>
      </div>
      <div class="modal-actions"><button class="btn" id="mapLocCancel">取消</button><button class="btn primary" id="mapLocSave">固定位置</button></div>`);
    const typeSelect = document.getElementById('mapLocType');
    const search = document.getElementById('mapLocSearch');
    const unitSelect = document.getElementById('mapLocUnit');
    const newWrap = document.getElementById('mapNewTowerWrap');
    const fill = () => {
      const query = search.value.trim().replace(/^#+/, '').toLowerCase();
      const units = App.units
        .filter(unit => unit.type === typeSelect.value)
        .filter(unit => !query || String(unit.name).toLowerCase().includes(query))
        .sort(compareUnitNames);
      const options = units.map(unit =>
        `<option value="${unit.id}">${this.escape(unit.name)}${unit.latitude != null ? '（已定位）' : ''}</option>`
      );
      if (typeSelect.value === 'tower') options.unshift('<option value="__new__">＋ 新建终端塔并定位</option>');
      unitSelect.innerHTML = options.join('') || '<option value="">无匹配设备</option>';
      newWrap.classList.toggle('hidden', unitSelect.value !== '__new__');
    };
    typeSelect.onchange = fill;
    search.oninput = fill;
    unitSelect.onchange = () => newWrap.classList.toggle('hidden', unitSelect.value !== '__new__');
    fill();
    document.getElementById('mapLocCancel').onclick = () => App.closeModal();
    document.getElementById('mapLocSave').onclick = async () => {
      const lat = Number(document.getElementById('mapLocLat').value);
      const lng = Number(document.getElementById('mapLocLng').value);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return alert('经纬度无效');
      let unit;
      if (unitSelect.value === '__new__') {
        const name = document.getElementById('mapNewTowerName').value.trim();
        if (!name) return alert('请输入终端塔名称');
        unit = {
          id: uid(),
          type: 'tower',
          brand: '',
          name,
          farm: '彰北中心站',
          model: '',
          createdAt: new Date().toISOString()
        };
      } else {
        unit = App.units.find(item => item.id === unitSelect.value);
      }
      if (!unit) return alert('请选择设备');
      unit.latitude = lat;
      unit.longitude = lng;
      unit.locationAccuracy = location.accuracy;
      unit.locatedAt = new Date().toISOString();
      await DB.put('units', unit);
      App.closeModal();
      await App.reload();
      this.render();
      this.setStatus(`${unit.name} 位置已固定`);
    };
  },

  async openCableModal() {
    const transformers = App.units
      .filter(unit => unit.type === 'transformer' && unit.latitude != null)
      .sort(compareUnitNames);
    const towers = App.units
      .filter(unit => unit.type === 'tower' && unit.latitude != null)
      .sort(compareUnitNames);
    if (!transformers.length || !towers.length) {
      alert('请先固定至少一台箱变和一座终端塔的位置');
      return;
    }
    App.modal(`<h3>记录地埋电缆走向</h3>
      <p class="dc-meta">开始后沿着电缆实际走向移动，系统会自动采集定位点。</p>
      <div class="m-field"><label>起点箱变</label><select id="cableFrom">${transformers.map(unit => `<option value="${unit.id}">${this.escape(unit.name)}</option>`).join('')}</select></div>
      <div class="m-field"><label>终点终端塔</label><select id="cableTo">${towers.map(unit => `<option value="${unit.id}">${this.escape(unit.name)}</option>`).join('')}</select></div>
      <div class="m-field"><label>路线名称</label><input id="cableName" placeholder="例如 68箱变至T01终端塔"></div>
      <div class="modal-actions"><button class="btn" id="cableCancel">取消</button><button class="btn primary" id="cableStart">开始记录</button></div>`);
    document.getElementById('cableCancel').onclick = () => App.closeModal();
    document.getElementById('cableStart').onclick = () => {
      const from = App.units.find(unit => unit.id === document.getElementById('cableFrom').value);
      const to = App.units.find(unit => unit.id === document.getElementById('cableTo').value);
      const name = document.getElementById('cableName').value.trim() || `${from.name}至${to.name}`;
      App.closeModal();
      this.startCableRecording(from, to, name);
    };
  },

  startCableRecording(from, to, name) {
    if (!navigator.geolocation) return alert('浏览器不支持定位');
    this.recording = {
      from,
      to,
      name,
      path: [{ lat: Number(from.latitude), lng: Number(from.longitude) }],
      samples: 0,
      startedAt: new Date().toISOString()
    };
    const button = document.getElementById('mapRecordCableBtn');
    button.textContent = '结束并保存电缆';
    button.classList.add('danger');
    this.watchId = navigator.geolocation.watchPosition(
      position => this.handleTrackPoint(position),
      error => console.error('电缆轨迹定位失败', error),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
    this.setStatus(`正在记录：${name}`);
  },

  handleTrackPoint(position) {
    if (!this.recording) return;
    const point = this.wgs84ToGcj02(position.coords.latitude, position.coords.longitude);
    const last = this.recording.path[this.recording.path.length - 1];
    if (!last || this.distanceMeters(last, point) >= 2) {
      this.recording.path.push(point);
      this.recording.samples++;
      this.renderTempPath();
      const length = this.pathLength(this.recording.path);
      this.setStatus(`正在记录：${this.recording.name} · ${this.recording.samples} 个点 · ${length.toFixed(0)} 米`);
    }
  },

  renderTempPath() {
    if (!this.map || !window.TMap || !this.recording) return;
    const paths = this.recording.path.map(point => new TMap.LatLng(point.lat, point.lng));
    const geometries = [{ id: 'recording', styleId: 'recording', paths }];
    if (!this.tempLayer) {
      this.tempLayer = new TMap.MultiPolyline({
        map: this.map,
        styles: {
          recording: new TMap.PolylineStyle({
            color: '#e53935',
            width: 7,
            borderWidth: 2,
            borderColor: '#ffffff',
            lineCap: 'round'
          })
        },
        geometries
      });
    } else {
      this.tempLayer.setGeometries(geometries);
    }
  },

  async finishCableRecording() {
    if (!this.recording) return;
    if (this.watchId != null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
    const route = this.recording;
    this.recording = null;
    const endPoint = { lat: Number(route.to.latitude), lng: Number(route.to.longitude) };
    const last = route.path[route.path.length - 1];
    if (!last || this.distanceMeters(last, endPoint) > 2) route.path.push(endPoint);
    if (route.samples < 2) {
      this.tempLayer?.setGeometries([]);
      this.resetCableButton();
      this.setStatus('轨迹点太少，未保存');
      return;
    }
    const saved = {
      id: uid(),
      name: route.name,
      fromUnitId: route.from.id,
      toUnitId: route.to.id,
      path: route.path,
      lengthM: this.pathLength(route.path),
      createdAt: new Date().toISOString()
    };
    await DB.putCableRoute(saved);
    this.routes.push(saved);
    this.tempLayer?.setGeometries([]);
    this.resetCableButton();
    this.render();
    this.updateCableToggle();
    this.setStatus(`电缆走向已保存，长度约 ${saved.lengthM.toFixed(0)} 米`);
  },

  resetCableButton() {
    const button = document.getElementById('mapRecordCableBtn');
    if (!button) return;
    button.textContent = '记录电缆走向';
    button.classList.remove('danger');
  },

  pathLength(path) {
    let length = 0;
    for (let index = 1; index < path.length; index++) {
      length += this.distanceMeters(path[index - 1], path[index]);
    }
    return length;
  },

  distanceMeters(a, b) {
    const radius = 6371000;
    const toRad = value => value * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * radius * Math.asin(Math.sqrt(h));
  },

  showUnit(unit) {
    const defects = App.defects.filter(defect => defect.unitId === unit.id);
    const distance = this.currentLocation
      ? this.distanceMeters(this.currentLocation, {
          lat: Number(unit.latitude),
          lng: Number(unit.longitude)
        })
      : null;
    const distanceItem = distance == null
      ? '<span>当前位置未定位</span>'
      : `<span>距我直线 ${this.formatDistance(distance)}</span>`;
    const deleteButton = App.isAdmin()
      ? '<button class="btn danger" id="mapDeleteUnit">删除设备</button>'
      : '';
    App.modal(`<h3>${this.escape(unit.name)}</h3>
      <p>${this.escape(DEVICE_TYPES[unit.type]?.name || unit.type)} · ${this.escape(unit.farm || '')}</p>
      <div class="dc-meta"><span>缺陷 ${defects.length} 项</span><span>设备定位精度 ±${Math.round(unit.locationAccuracy || 0)} 米</span>${distanceItem}</div>
      <div class="modal-actions">
        ${deleteButton}
        <button class="btn" onclick="App.closeModal()">关闭</button>
        <button class="btn primary" id="mapOpenLedger">查看台账</button>
      </div>`);
    const deleteUnit = document.getElementById('mapDeleteUnit');
    if (deleteUnit) {
      deleteUnit.onclick = () => {
        App.closeModal();
        App.confirmDeleteUnit(unit.id);
      };
    }
    document.getElementById('mapOpenLedger').onclick = () => {
      App.closeModal();
      App.currentUnitId = unit.id;
      App.showView('ledger');
      App.renderLedger();
    };
  },

  escape(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])
    );
  }
};

window.DeviceMap = DeviceMap;
