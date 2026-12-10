import React from 'react';
import { EraLighting, LandmarkPalette, LandmarkSpec, LandmarkType } from '../types/game';

interface SkyTheme {
  bands: string[];
  starOpacity: number;
  cloudFill: string;
  mountainMain: string;
  mountainLit: string;
  snowCap: string;
  hillFill: string;
  roadCurb: string;
  roadFill: string;
  roadShadow: string;
  groundFill: string;
}

const SKY_THEMES: Record<EraLighting, SkyTheme> = {
  dawn: {
    bands: [
      '#15132e',
      '#1d1a3d',
      '#28234c',
      '#392d59',
      '#513863',
      '#6d4468',
      '#8c5368',
      '#ab6563',
      '#c77b5e',
      '#de945c',
      '#ebb065',
    ],
    starOpacity: 0.72,
    cloudFill: '#e6cfe0',
    mountainMain: '#705269',
    mountainLit: '#946c78',
    snowCap: '#f5eae6',
    hillFill: '#543c4a',
    roadCurb: '#c4a688',
    roadFill: '#6b5546',
    roadShadow: '#8c725e',
    groundFill: '#4d3b32',
  },
  golden: {
    bands: [
      '#181230',
      '#231838',
      '#321e3f',
      '#462642',
      '#5c2e43',
      '#753944',
      '#904744',
      '#aa5847',
      '#bf6c4b',
      '#d08153',
      '#dc945d',
    ],
    starOpacity: 0.82,
    cloudFill: '#d7c9df',
    mountainMain: '#8b5542',
    mountainLit: '#a66a4c',
    snowCap: '#f2e6d8',
    hillFill: '#6b3e36',
    roadCurb: '#bfa180',
    roadFill: '#685240',
    roadShadow: '#8b6f56',
    groundFill: '#523f31',
  },
  dusk: {
    bands: [
      '#110d24',
      '#191230',
      '#241638',
      '#341b3d',
      '#472140',
      '#5c2941',
      '#733341',
      '#8a3f42',
      '#9f4d44',
      '#b35f48',
      '#c2734d',
    ],
    starOpacity: 0.92,
    cloudFill: '#c7b5d4',
    mountainMain: '#633c44',
    mountainLit: '#824e50',
    snowCap: '#e4d5cf',
    hillFill: '#492b33',
    roadCurb: '#ab8f76',
    roadFill: '#57443a',
    roadShadow: '#785e4d',
    groundFill: '#42322b',
  },
};

function renderLandmarkPixels(type: LandmarkType, p: LandmarkPalette): React.ReactNode {
  switch (type) {
    case 'cruciform_cathedral':
      return (
        <g transform="translate(175, 0)">
          <rect x="0" y="196" width="164" height="3" fill="#0c0916" opacity="0.35" />
          <rect x="4" y="191" width="156" height="5" fill={p.stoneShadow} />
          <rect x="74" y="193" width="16" height="3" fill={p.stoneHighlight} />
          {/* Outer Georgian monastic enclosure walls */}
          <rect x="6" y="174" width="152" height="19" fill={p.stoneShadow} />
          <rect x="2" y="164" width="14" height="29" fill={p.stone} />
          <rect x="148" y="164" width="14" height="29" fill={p.stone} />
          <rect x="2" y="160" width="14" height="4" fill={p.roof} />
          <rect x="148" y="160" width="14" height="4" fill={p.roof} />
          {/* Main basilica wings */}
          <rect x="30" y="144" width="104" height="49" fill={p.stone} />
          <rect x="30" y="144" width="104" height="4" fill={p.stoneHighlight} />
          <polygon points="30,144 48,132 64,144" fill={p.roof} />
          <polygon points="100,144 116,132 134,144" fill={p.roof} />
          {/* Tall central nave & apse */}
          <rect x="52" y="126" width="60" height="67" fill={p.stoneHighlight} />
          <rect x="56" y="130" width="52" height="63" fill={p.stone} />
          {/* Central octagonal Georgian drum */}
          <rect x="68" y="100" width="28" height="28" fill={p.stoneHighlight} />
          <rect x="78" y="100" width="18" height="28" fill={p.stone} />
          {/* Fluted conical umbrella dome */}
          <polygon points="82,74 62,100 102,100" fill={p.roof} />
          <polygon points="82,74 62,100 82,100" fill={p.stoneHighlight} opacity="0.25" />
          {/* Golden Bolnisi Cross finial */}
          <rect x="81" y="62" width="2" height="12" fill={p.accent} />
          <rect x="78" y="66" width="8" height="2" fill={p.accent} />
          {/* Arched liturgical slit windows & oak portal */}
          <rect x="79" y="108" width="6" height="12" fill={p.accent} opacity="0.9" />
          <rect x="62" y="144" width="5" height="14" fill={p.stoneShadow} />
          <rect x="97" y="144" width="5" height="14" fill={p.stoneShadow} />
          <rect x="77" y="166" width="10" height="27" fill="#231814" />
        </g>
      );

    case 'domed_church':
      return (
        <g transform="translate(188, 0)">
          <rect x="14" y="196" width="116" height="3" fill="#0c0916" opacity="0.35" />
          <rect x="16" y="191" width="112" height="5" fill={p.stoneShadow} />
          <rect x="64" y="193" width="16" height="3" fill={p.stoneHighlight} />
          <rect x="18" y="180" width="108" height="13" fill={p.stoneShadow} />
          <rect x="18" y="178" width="108" height="3" fill={p.stoneHighlight} />
          <rect x="34" y="140" width="76" height="42" fill={p.stone} />
          <rect x="34" y="140" width="76" height="4" fill={p.stoneHighlight} />
          <polygon points="34,140 72,122 110,140" fill={p.roof} />
          <rect x="58" y="100" width="28" height="24" fill={p.stoneHighlight} />
          <rect x="72" y="100" width="14" height="24" fill={p.stone} />
          <polygon points="72,76 53,100 91,100" fill={p.roof} />
          <rect x="71" y="66" width="2" height="10" fill={p.accent} />
          <rect x="68" y="69" width="8" height="2" fill={p.accent} />
          <rect x="70" y="107" width="4" height="11" fill={p.accent} opacity="0.85" />
          <rect x="46" y="150" width="5" height="12" fill={p.accent} opacity="0.55" />
          <rect x="93" y="150" width="5" height="12" fill={p.accent} opacity="0.55" />
          <rect x="66" y="156" width="12" height="35" fill="#231814" />
        </g>
      );

    case 'hilltop_fortress':
      return (
        <g transform="translate(172, 0)">
          {/* Rocky crag base */}
          <polygon points="0,198 22,162 146,158 172,198" fill={p.stoneShadow} />
          {/* Curtained fortress walls & stepped upper keep */}
          <rect x="26" y="144" width="118" height="40" fill={p.stone} />
          <rect x="44" y="124" width="82" height="26" fill={p.stoneHighlight} />
          <rect x="56" y="114" width="58" height="14" fill={p.stone} />
          {/* Left & Right Corner Watchtowers */}
          <rect x="20" y="122" width="22" height="64" fill={p.stoneHighlight} />
          <rect x="128" y="122" width="22" height="64" fill={p.stone} />
          {/* Crenellations */}
          {[20, 28, 36, 128, 136, 144].map((cx) => (
            <rect key={cx} x={cx} y="117" width="5" height="5" fill={p.stoneHighlight} />
          ))}
          {[56, 68, 80, 92, 104].map((cx) => (
            <rect key={cx} x={cx} y="109" width="6" height="5" fill={p.roof} />
          ))}
          {/* Torchlit arrow slits & main gate */}
          <rect x="29" y="132" width="4" height="7" fill={p.accent} />
          <rect x="137" y="132" width="4" height="7" fill={p.accent} />
          <rect x="74" y="128" width="4" height="7" fill={p.accent} />
          <rect x="92" y="128" width="4" height="7" fill={p.accent} />
          <rect x="76" y="160" width="18" height="28" fill="#231517" />
          <rect x="78" y="162" width="14" height="3" fill={p.roof} />
        </g>
      );

    case 'mountain_tower':
      return (
        <g transform="translate(178, 0)">
          {/* Steep alpine slate ridge */}
          <polygon points="0,198 34,158 94,154 148,198" fill={p.stoneShadow} />
          {/* Tall Svan / Khevsurian stone watchtower (left) */}
          <polygon points="36,174 42,92 64,92 70,174" fill={p.stoneHighlight} />
          <polygon points="53,92 64,92 70,174 53,174" fill={p.stone} />
          {/* Machicolated tower crown */}
          <rect x="38" y="84" width="30" height="8" fill={p.stoneShadow} />
          <rect x="40" y="80" width="5" height="4" fill={p.stoneHighlight} />
          <rect x="50" y="80" width="5" height="4" fill={p.stoneHighlight} />
          <rect x="60" y="80" width="5" height="4" fill={p.stoneHighlight} />
          <polygon points="53,70 40,84 66,84" fill={p.roof} />
          {/* Alpine stone church beside tower (Gergeti / Shatili sanctuary) */}
          <rect x="78" y="134" width="46" height="34" fill={p.stone} />
          <rect x="92" y="114" width="18" height="20" fill={p.stoneHighlight} />
          <polygon points="101,98 89,114 113,114" fill={p.roof} />
          <rect x="100" y="90" width="2" height="8" fill={p.accent} />
          <rect x="98" y="92" width="6" height="2" fill={p.accent} />
          {/* Glowing alpine windows */}
          <rect x="50" y="106" width="5" height="8" fill={p.accent} />
          <rect x="50" y="128" width="5" height="8" fill={p.accent} opacity="0.7" />
          <rect x="99" y="120" width="4" height="7" fill={p.accent} />
          <rect x="96" y="148" width="9" height="20" fill="#231d26" />
        </g>
      );

    case 'cave_monastery':
      return (
        <g transform="translate(156, 0)">
          {/* Layered cliff wall carved into tiers (Vardzia / David Gareja) */}
          <polygon points="8,198 18,118 76,104 148,110 184,128 196,198" fill={p.stone} />
          <polygon points="18,118 76,104 148,110 148,128 18,132" fill={p.stoneHighlight} />
          <polygon points="122,126 184,128 196,198 112,198" fill={p.stoneShadow} />
          {/* Carved upper terrace gallery & arched caves */}
          {[32, 52, 72, 92, 112, 132].map((cx, i) => (
            <g key={cx}>
              <rect x={cx} y="130" width="12" height="14" fill="#241515" />
              <rect
                x={cx + 3}
                y="135"
                width="6"
                height="5"
                fill={p.accent}
                opacity={i % 2 === 0 ? 0.8 : 0.35}
              />
            </g>
          ))}
          {/* Lower cliff chambers */}
          {[26, 48, 70, 120, 144].map((cx) => (
            <rect key={cx} x={cx} y="158" width="14" height="18" fill="#1d1112" />
          ))}
          {/* Central cliff bell-tower arch & rock chapel */}
          <rect x="90" y="146" width="22" height="52" fill={p.stoneHighlight} />
          <rect x="94" y="152" width="14" height="14" fill="#241515" />
          <rect x="99" y="154" width="4" height="6" fill={p.accent} />
          <polygon points="101,134 89,146 113,146" fill={p.roof} />
          <rect x="100" y="126" width="2" height="8" fill={p.accent} />
        </g>
      );

    case 'royal_palace':
      return (
        <g transform="translate(166, 0)">
          {/* Outer royal fortress perimeter (Batonis Tsikhe / Geguti) */}
          <rect x="12" y="162" width="150" height="36" fill={p.stoneShadow} />
          <rect x="8" y="140" width="18" height="58" fill={p.stone} />
          <rect x="148" y="140" width="18" height="58" fill={p.stone} />
          <polygon points="17,128 6,140 28,140" fill={p.roof} />
          <polygon points="157,128 146,140 168,140" fill={p.roof} />
          {/* Grand Royal Palace Hall with Georgian colonnade & wooden balcony */}
          <rect x="34" y="126" width="106" height="72" fill={p.stoneHighlight} />
          <rect x="34" y="126" width="106" height="5" fill={p.roof} />
          <polygon points="30,126 87,104 144,126" fill={p.roof} />
          {/* Royal wooden carved balcony strip */}
          <rect x="42" y="146" width="90" height="8" fill="#593524" />
          <rect x="42" y="145" width="90" height="2" fill={p.accent} opacity="0.7" />
          {/* Pointed arcade arches */}
          {[48, 68, 88, 108].map((ax) => (
            <g key={ax}>
              <rect x={ax} y="132" width="12" height="12" fill={p.accent} opacity="0.8" />
              <rect x={ax} y="160" width="12" height="18" fill="#28161a" />
            </g>
          ))}
          {/* Central palace portal */}
          <rect x="78" y="168" width="18" height="30" fill="#1e1116" />
          <rect x="84" y="112" width="6" height="8" fill={p.accent} />
        </g>
      );
  }
}

interface ScenicBackdropProps {
  lighting: EraLighting;
  landmark?: LandmarkSpec;
  nextLandmark?: LandmarkSpec | null;
  isRiding?: boolean;
  parallaxX?: number;
  className?: string;
}

export const ScenicBackdrop: React.FC<ScenicBackdropProps> = ({
  lighting,
  landmark,
  nextLandmark,
  isRiding = false,
  parallaxX = 0,
  className = '',
}) => {
  const theme = SKY_THEMES[lighting];
  const shiftSky = Math.round(parallaxX * 3);
  const shiftMtn = Math.round(parallaxX * 7);
  const shiftHill = Math.round(parallaxX * 12);

  return (
    <svg
      viewBox="0 0 480 270"
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      {/* 11-band stepped sky gradient */}
      {theme.bands.map((fill, idx) => (
        <rect
          key={idx}
          x="0"
          y={idx * 18}
          width="480"
          height={idx === 10 ? 20 : 18}
          fill={fill}
        />
      ))}

      {/* Crisp scattered pixel stars */}
      <g transform={`translate(${shiftSky}, 0)`} opacity={theme.starOpacity}>
        <rect x="28" y="18" width="2" height="2" fill="#f6efe4" />
        <rect x="74" y="34" width="2" height="2" fill="#f8cf70" />
        <rect x="118" y="14" width="2" height="2" fill="#f6efe4" />
        <rect x="164" y="28" width="2" height="2" fill="#b7a7d6" />
        <rect x="216" y="16" width="2" height="2" fill="#f6efe4" />
        <rect x="256" y="38" width="2" height="2" fill="#f8cf70" />
        <rect x="304" y="20" width="2" height="2" fill="#f6efe4" />
        <rect x="358" y="32" width="2" height="2" fill="#b7a7d6" />
        <rect x="412" y="16" width="2" height="2" fill="#f6efe4" />
        <rect x="448" y="40" width="2" height="2" fill="#f8cf70" />
        <rect x="382" y="24" width="2" height="6" fill="#d9cef2" />
        <rect x="380" y="26" width="6" height="2" fill="#d9cef2" />
      </g>

      {/* Translucent drifting pixel cloud puffs */}
      <g className="anim-cloud-drift" opacity="0.22">
        <rect x="64" y="24" width="24" height="4" fill={theme.cloudFill} />
        <rect x="68" y="21" width="14" height="3" fill={theme.cloudFill} />
        <rect x="262" y="44" width="38" height="5" fill={theme.cloudFill} />
        <rect x="268" y="40" width="24" height="4" fill={theme.cloudFill} />
        <rect x="404" y="56" width="28" height="4" fill={theme.cloudFill} />
      </g>

      {/* Distant Greater Caucasus mountain ridge (parallax layer 1) */}
      <g transform={`translate(${shiftMtn}, 0)`}>
        <polygon
          points="-20,194 26,158 58,172 96,126 132,162 174,136 210,168 248,122 288,162 332,138 370,168 414,128 450,162 500,148 500,198 -20,198"
          fill={theme.mountainMain}
        />
        <polygon points="96,126 96,162 70,162" fill={theme.mountainLit} />
        <polygon points="248,122 248,162 220,162" fill={theme.mountainLit} />
        <polygon points="414,128 414,162 386,162" fill={theme.mountainLit} />
        <polygon points="96,126 86,138 93,136 98,140 106,135" fill={theme.snowCap} />
        <polygon points="248,122 238,135 246,133 251,137 259,132" fill={theme.snowCap} />
        <polygon points="414,128 405,139 412,137 417,140 424,135" fill={theme.snowCap} />
      </g>

      {/* Mid-distance rolling Kartli hills (parallax layer 2) */}
      <g transform={`translate(${shiftHill}, 0)`}>
        <polygon
          points="-20,198 34,174 88,182 140,168 198,184 256,170 318,184 384,172 444,186 500,176 500,198 -20,198"
          fill={theme.hillFill}
        />
      </g>

      {/* Active Historical Landmark (slides left & fades during horse ride) */}
      {landmark && (
        <g className={isRiding ? 'anim-landmark-exit' : ''}>
          {renderLandmarkPixels(landmark.type, landmark.palette)}
        </g>
      )}

      {/* Next Historical Landmark (enters from right & morphs in during 3s horse ride) */}
      {isRiding && nextLandmark && (
        <g className="anim-landmark-enter">
          {renderLandmarkPixels(nextLandmark.type, nextLandmark.palette)}
        </g>
      )}

      {/* Full-width Eraly-style Causeway Road & Textured Foreground Earth */}
      <rect x="0" y="196" width="480" height="2" fill={theme.roadCurb} />
      <rect x="0" y="198" width="480" height="20" fill={theme.roadFill} />
      <rect x="0" y="218" width="480" height="2" fill={theme.roadShadow} />
      <rect x="0" y="220" width="480" height="50" fill={theme.groundFill} />

      {/* Dashed road stones (scroll seamlessly during horse ride) */}
      <g className={isRiding ? 'anim-road-scroll' : ''}>
        {Array.from({ length: 34 }).map((_, i) => (
          <React.Fragment key={i}>
            <rect x={i * 20 + 4} y="203" width="6" height="1" fill={theme.roadShadow} />
            <rect x={i * 20 + 10} y="210" width="8" height="2" fill={theme.roadCurb} opacity="0.7" />
            <rect x={i * 20 + 2} y="228" width="3" height="2" fill="#2c211b" opacity="0.7" />
            <rect x={i * 20 + 14} y="242" width="3" height="2" fill="#2c211b" opacity="0.7" />
            <rect x={i * 20 + 7} y="256" width="3" height="2" fill="#2c211b" opacity="0.7" />
          </React.Fragment>
        ))}
      </g>
    </svg>
  );
};
