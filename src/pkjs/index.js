// Weather and the Plugin bottom bar are read from the Pebble app's plugins, so they follow the
// locations, provider, units and preferred readings set there.

var ZONES = [
  ['Pacific/Honolulu', 'HONOLULU'], ['America/Anchorage', 'ANCHORAGE'],
  ['America/Los_Angeles', 'LA'], ['America/Denver', 'DENVER'], ['America/Chicago', 'CHICAGO'],
  ['America/New_York', 'NEW YORK'], ['America/Toronto', 'TORONTO'],
  ['America/Mexico_City', 'MEXICO'], ['America/Sao_Paulo', 'SAO PAULO'],
  ['Atlantic/Reykjavik', 'REYKJAVIK'], ['Europe/Dublin', 'DUBLIN'], ['Europe/London', 'LONDON'],
  ['Europe/Lisbon', 'LISBON'], ['Europe/Paris', 'PARIS'], ['Europe/Madrid', 'MADRID'],
  ['Europe/Berlin', 'BERLIN'], ['Europe/Amsterdam', 'AMSTERDAM'], ['Europe/Rome', 'ROME'],
  ['Europe/Stockholm', 'STOCKHOLM'], ['Europe/Athens', 'ATHENS'], ['Europe/Istanbul', 'ISTANBUL'],
  ['Africa/Cairo', 'CAIRO'], ['Africa/Lagos', 'LAGOS'], ['Africa/Johannesburg', 'JO\'BURG'],
  ['Europe/Moscow', 'MOSCOW'], ['Asia/Dubai', 'DUBAI'], ['Asia/Karachi', 'KARACHI'],
  ['Asia/Kolkata', 'INDIA'], ['Asia/Bangkok', 'BANGKOK'], ['Asia/Singapore', 'SINGAPORE'],
  ['Asia/Hong_Kong', 'HONG KONG'], ['Asia/Shanghai', 'SHANGHAI'], ['Asia/Taipei', 'TAIPEI'],
  ['Asia/Seoul', 'SEOUL'], ['Asia/Tokyo', 'TOKYO'], ['Australia/Perth', 'PERTH'],
  ['Australia/Sydney', 'SYDNEY'], ['Pacific/Auckland', 'AUCKLAND']
];

// Weather plugin condition codes -> PhosphorWeather glyphs.
var ICONS = { sun: 'a', partly_cloudy: 'c', cloudy: 'c', light_rain: 'd', heavy_rain: 'd',
  light_snow: 'e', heavy_snow: 'e', rain_and_snow: 'e' };

function settings() {
  var s = Object.assign({ ZONE: 'Europe/Dublin', TZ_LABEL: '', COMPLICATION: '0', THEME: '0', ACCENT: 0xFF5555 },
    JSON.parse(localStorage.getItem('clay-settings')));
  // Clay, used up to 1.0.0, stored the accent as a number.
  if (typeof s.ACCENT === 'number') s.ACCENT = '#' + ('00000' + s.ACCENT.toString(16)).slice(-6);
  return s;
}

// Minutes east of UTC for an IANA zone right now (DST-aware).
function offsetMinutes(zone) {
  if (typeof Intl === 'undefined') return 0;  // the emulator has no Intl
  var now = new Date(Math.floor(Date.now() / 60000) * 60000);
  var p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric',
    month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(now).forEach(function (x) { p[x.type] = +x.value; });
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - now.getTime()) / 60000);
}

// Overlapping messages get dropped, so updates are merged and everything is sent at once.
var message = {}, pending;
function send(update) {
  Object.assign(message, update);
  clearTimeout(pending);
  pending = setTimeout(function () { Pebble.sendAppMessage(message); }, 200);
}

function apply() {
  var s = settings();
  var label = s.TZ_LABEL.trim();
  if (!label) {
    ZONES.forEach(function (z) { if (z[0] === s.ZONE) label = z[1]; });
  }
  var rgb = parseInt(s.ACCENT.slice(1), 16);
  send({
    TZ_OFFSET: offsetMinutes(s.ZONE),
    TZ_LABEL: label.toUpperCase().slice(0, 9),
    COMPLICATION: +s.COMPLICATION,
    THEME: +s.THEME,
    ACCENT: (Math.round((rgb >> 16 & 255) / 85) << 4) | (Math.round((rgb >> 8 & 255) / 85) << 2) |
      Math.round((rgb & 255) / 85)
  });
  watchPlugin(+s.COMPLICATION === 5);
}

function watchWeather() {
  Pebble.subscribeToSource({
    category: 'weather', item: 'location', properties: ['temperature', 'condition_code'],
    onData: function (e) {
      var p = e.instances[0] && e.instances[0].properties;
      if (!p || !p.temperature) return;
      send({ TEMP: p.temperature.shortText.text,
        ICON: ICONS[p.condition_code && p.condition_code.longText.text] || '' });
    },
    onError: function (e) { console.log('weather: ' + e.code); }
  });
}

// The Plugin bar shows the first of the user's preferred readings (Settings > Plugins >
// Complications) that has a value; ones Homeface has no permission for never get one.
var preferred, subscriptions = [], readings;
function show(i, reading) {
  readings[i] = reading;
  var first = readings.findIndex(Boolean);
  if (first >= 0 && first < i) return;
  var shown = readings[first] || ['Plugin', '--'];
  send({ PLUGIN_LABEL: shown[0].toUpperCase().slice(0, 12), PLUGIN_VALUE: shown[1].toUpperCase().slice(0, 8) });
}

function watchReadings(e) {
  subscriptions.forEach(function (s) { s.unsubscribe(); });
  readings = [];
  subscriptions = e.instances.map(function (instance, i) {
    var slot = instance.properties, property = slot.property.shortText.text;
    return Pebble.subscribeToSource({
      category: slot.category.shortText.text, item: slot.item.shortText.text, properties: ['name', property],
      onData: function (e) {
        var source = e.instances[slot.index.numericValue.value];
        var p = source && source.properties, v = p && p[property] || {}, n = v.numericValue;
        var value = v.shortText ? v.shortText.text : n && Math.round(n.value) + (n.unit || '');
        show(i, value && [p.name ? p.name.shortText.text : property.replace(/_/g, ' '), value]);
      },
      onError: function () { show(i, readings[i]); }
    });
  });
  if (!subscriptions.length) show(0);
}

function watchPlugin(on) {
  if (on === !!preferred) return;
  if (on) {
    preferred = Pebble.subscribeToSource({ category: 'preferences', item: 'complications', onData: watchReadings });
  } else {
    preferred.unsubscribe();
    preferred = null;
    watchReadings({ instances: [] });
  }
}

Pebble.addEventListener('ready', function () {
  apply();
  watchWeather();
});
Pebble.addEventListener('appmessage', apply);  // the watch asks every 30 minutes

// The settings page sends null to read the settings, or the new ones to save them.
Pebble.addEventListener('configmessage', function (e) {
  if (e.data) {
    localStorage.setItem('clay-settings', JSON.stringify(e.data));
    apply();
  }
  e.respond({ settings: settings(), zones: ZONES.map(function (z) { return z[0]; }) });
});
