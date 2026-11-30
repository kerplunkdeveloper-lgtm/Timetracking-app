import { Ionicons } from '@expo/vector-icons';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { T } from '@/components/ui';
import type { TeamMember } from '@/services/teamLiveSync';
import { type GpsPoint, haversineKm } from '@/store/walking';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const MEMBER_COLORS = ['#3DA9FC', '#2BD9A0', '#FF7A3D', '#A86BFF', '#F5B83D', '#FF4D8D'];

interface Props {
  selfId: string;
  selfPoint: GpsPoint | null;
  route: GpsPoint[];
  members: TeamMember[];
  accentColor: string;
}

export function TeamLiveMap({ selfId, selfPoint, route, members, accentColor }: Props) {
  const { c, dark } = useTheme();

  // On Web: render interactive OpenStreetMap/Leaflet map when at least one coordinate exists
  const center = selfPoint ?? (members[0] ? { lat: members[0].lat, lng: members[0].lng, t: members[0].updatedAt } : null);

  if (Platform.OS === 'web' && center) {
    const html = buildLeafletHtml(center.lat, center.lng, selfId, selfPoint, route, members, accentColor, dark);
    return (
      <View style={[styles.mapWrap, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
        <iframe
          srcDoc={html}
          style={{ width: '100%', height: 220, border: 'none', borderRadius: 16 }}
          title="Team Live Map"
          sandbox="allow-scripts"
        />
      </View>
    );
  }

  return (
    <RadarLiveMap
      selfId={selfId}
      selfPoint={selfPoint}
      route={route}
      members={members}
      accentColor={accentColor}
      bg={c.surfaceAlt}
      border={c.border}
      text={c.text}
      muted={c.textMuted}
    />
  );
}

function RadarLiveMap({
  selfId,
  selfPoint,
  route,
  members,
  accentColor,
  bg,
  border,
  text,
  muted,
}: {
  selfId: string;
  selfPoint: GpsPoint | null;
  route: GpsPoint[];
  members: TeamMember[];
  accentColor: string;
  bg: string;
  border: string;
  text: string;
  muted: string;
}) {
  const allPts: { lat: number; lng: number }[] = [
    ...(selfPoint ? [selfPoint] : []),
    ...route,
    ...members.map((m) => ({ lat: m.lat, lng: m.lng })),
  ];

  if (allPts.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: bg, borderColor: border }]}>
        <Ionicons name="locate-outline" size={26} color={muted} />
        <T variant="caption" muted style={{ marginTop: 6, textAlign: 'center' }}>
          Waiting for GPS signal from you or a teammate…
        </T>
      </View>
    );
  }

  const minLat = Math.min(...allPts.map((p) => p.lat));
  const maxLat = Math.max(...allPts.map((p) => p.lat));
  const minLng = Math.min(...allPts.map((p) => p.lng));
  const maxLng = Math.max(...allPts.map((p) => p.lng));
  const spanLat = Math.max(0.001, maxLat - minLat);
  const spanLng = Math.max(0.001, maxLng - minLng);

  const W = 320;
  const H = 200;
  const pad = 26;
  const toXY = (lat: number, lng: number) => ({
    x: pad + ((lng - minLng) / spanLng) * (W - pad * 2),
    y: H - pad - ((lat - minLat) / spanLat) * (H - pad * 2),
  });

  const routeStr = route.map((p) => {
    const pt = toXY(p.lat, p.lng);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  return (
    <View style={[styles.mapWrap, { backgroundColor: bg, borderColor: border }]}>
      <Svg width="100%" height={200} viewBox={`0 0 ${W} ${H}`}>
        <Circle cx={W / 2} cy={H / 2} r={38} stroke={alpha(text, 0.09)} strokeWidth={1} fill="none" />
        <Circle cx={W / 2} cy={H / 2} r={76} stroke={alpha(text, 0.06)} strokeWidth={1} fill="none" />
        <Line x1={W / 2} y1={10} x2={W / 2} y2={H - 10} stroke={alpha(text, 0.05)} strokeWidth={1} />
        <Line x1={12} y1={H / 2} x2={W - 12} y2={H / 2} stroke={alpha(text, 0.05)} strokeWidth={1} />
        <SvgText x={W / 2} y={14} fill={muted} fontSize="9" textAnchor="middle">N</SvgText>

        {route.length >= 2 && (
          <Polyline points={routeStr} fill="none" stroke={accentColor} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        )}

        {members.map((m, idx) => {
          const { x, y } = toXY(m.lat, m.lng);
          const isSelf = m.id === selfId;
          const col = isSelf ? accentColor : MEMBER_COLORS[idx % MEMBER_COLORS.length];
          return (
            <Circle
              key={m.id}
              cx={x}
              cy={y}
              r={isSelf ? 7 : 6}
              fill={col}
              stroke="#FFFFFF"
              strokeWidth={2}
            />
          );
        })}

        {selfPoint && !members.some((m) => m.id === selfId) && (
          <Circle
            cx={toXY(selfPoint.lat, selfPoint.lng).x}
            cy={toXY(selfPoint.lat, selfPoint.lng).y}
            r={7}
            fill={accentColor}
            stroke="#FFFFFF"
            strokeWidth={2}
          />
        )}
      </Svg>
      <View style={styles.legendRow}>
        {members.slice(0, 4).map((m, idx) => {
          const isSelf = m.id === selfId;
          const col = isSelf ? accentColor : MEMBER_COLORS[idx % MEMBER_COLORS.length];
          const away = selfPoint && !isSelf ? `${Math.round(haversineKm(selfPoint, { lat: m.lat, lng: m.lng, t: 0 }) * 1000)}m` : null;
          return (
            <View key={m.id} style={[styles.legendChip, { backgroundColor: alpha(col, 0.14) }]}>
              <View style={[styles.legendDot, { backgroundColor: col }]} />
              <Text style={[styles.legendText, { color: text }]} numberOfLines={1}>
                {isSelf ? 'You' : m.name}{away ? ` · ${away}` : ''}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function buildLeafletHtml(
  lat: number,
  lng: number,
  selfId: string,
  selfPoint: GpsPoint | null,
  route: GpsPoint[],
  members: TeamMember[],
  accentColor: string,
  dark: boolean,
): string {
  const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch);
  const markers = members.map((m, i) => ({
    name: esc(m.id === selfId ? `${m.name} (You)` : m.name),
    lat: m.lat,
    lng: m.lng,
    steps: m.steps,
    color: m.id === selfId ? accentColor : MEMBER_COLORS[i % MEMBER_COLORS.length],
  }));
  if (selfPoint && !members.some((m) => m.id === selfId)) {
    markers.push({ name: 'You', lat: selfPoint.lat, lng: selfPoint.lng, steps: 0, color: accentColor });
  }
  const routeArr = route.map((p) => [p.lat, p.lng]);
  const tileUrl = dark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;padding:0;width:100%;height:100%;background:#11131a;}</style>
</head>
<body>
<div id="m"></div>
<script>
const map=L.map('m',{zoomControl:true,attributionControl:false}).setView([${lat},${lng}],15);
L.tileLayer('${tileUrl}',{maxZoom:19}).addTo(map);
const pts=${JSON.stringify(routeArr)};
if(pts.length>=2){L.polyline(pts,{color:'${accentColor}',weight:4}).addTo(map);}
const ms=${JSON.stringify(markers)};
const bounds=[];
ms.forEach(m=>{
  bounds.push([m.lat,m.lng]);
  L.circleMarker([m.lat,m.lng],{radius:8,color:'#fff',weight:2,fillColor:m.color,fillOpacity:1})
    .bindTooltip(m.name+' · '+m.steps.toLocaleString()+' steps',{permanent:true,direction:'top',offset:[0,-6]})
    .addTo(map);
});
if(bounds.length>1){map.fitBounds(bounds,{padding:[30,30]});}
</script>
</body>
</html>`;
}

const styles = StyleSheet.create({
  mapWrap: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  empty: { height: 150, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 10, paddingTop: 4 },
  legendChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  legendDot: { width: 7, height: 7, borderRadius: 3.5 },
  legendText: { fontFamily: fonts.medium, fontSize: 11 },
});
