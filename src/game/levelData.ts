import type { LocationDef, LocationId, PlatformDef, ZoneDef } from './types';

export const START_SPAWN = { x: 0, y: 0, z: 4.5 };

export const ZONES: ZoneDef[] = [
  {
    id: 'ruins',
    name: 'Meadow Ruins',
    minY: -20,
    maxY: 26,
    skyTop: 0x3b7ec2,
    skyMid: 0x7cb6e6,
    skyHorizon: 0xdcebf7,
    fogColor: 0xd6e6f4,
    fogDensity: 0.0024,
    sunColor: 0xfff0d1,
    sunIntensity: 2.35,
    hemiSky: 0x9cd0ff,
    hemiGround: 0x8b7355,
    accentHex: '#7bc47f',
  },
  {
    id: 'foundry',
    name: 'Amber Foundry',
    minY: 26,
    maxY: 52,
    skyTop: 0x3464a3,
    skyMid: 0x92a8c8,
    skyHorizon: 0xf4cfa0,
    fogColor: 0xeacba7,
    fogDensity: 0.0026,
    sunColor: 0xffd296,
    sunIntensity: 2.45,
    hemiSky: 0xb7d4f2,
    hemiGround: 0x9a6442,
    accentHex: '#e6a057',
  },
  {
    id: 'spire',
    name: 'Cloud Spire',
    minY: 52,
    maxY: 78,
    skyTop: 0x1e4a8c,
    skyMid: 0x5c94d4,
    skyHorizon: 0xd2e6f7,
    fogColor: 0xcbe0f4,
    fogDensity: 0.0023,
    sunColor: 0xfff4e0,
    sunIntensity: 2.5,
    hemiSky: 0xaad4ff,
    hemiGround: 0x62738a,
    accentHex: '#6ec7e8',
  },
  {
    id: 'zenith',
    name: 'Solar Zenith',
    minY: 78,
    maxY: 100,
    skyTop: 0x132852,
    skyMid: 0x385e96,
    skyHorizon: 0xefc08e,
    fogColor: 0xd9beaa,
    fogDensity: 0.0021,
    sunColor: 0xffcf88,
    sunIntensity: 2.65,
    hemiSky: 0x91b4e6,
    hemiGround: 0x5d4c40,
    accentHex: '#f1c76e',
  },
];

const VOLCANIC_ZONES: ZoneDef[] = [
  {
    id: 'ruins',
    name: 'Basalt Gate',
    minY: -20,
    maxY: 22,
    skyTop: 0x1b1526,
    skyMid: 0x572b2c,
    skyHorizon: 0xc86332,
    fogColor: 0x87402a,
    fogDensity: 0.0029,
    sunColor: 0xffb36b,
    sunIntensity: 2.25,
    hemiSky: 0xffa67a,
    hemiGround: 0x3b1f1a,
    accentHex: '#f0834a',
  },
  {
    id: 'foundry',
    name: 'Smelter Stack',
    minY: 22,
    maxY: 44,
    skyTop: 0x191022,
    skyMid: 0x492228,
    skyHorizon: 0xb84c27,
    fogColor: 0x773322,
    fogDensity: 0.003,
    sunColor: 0xff9f52,
    sunIntensity: 2.35,
    hemiSky: 0xf49464,
    hemiGround: 0x331612,
    accentHex: '#ff7043',
  },
  {
    id: 'spire',
    name: 'Cinder Crown',
    minY: 44,
    maxY: 66,
    skyTop: 0x140f1e,
    skyMid: 0x3b2030,
    skyHorizon: 0xd4783c,
    fogColor: 0x7c452d,
    fogDensity: 0.0026,
    sunColor: 0xffc67d,
    sunIntensity: 2.5,
    hemiSky: 0xffbc88,
    hemiGround: 0x301e1b,
    accentHex: '#ffaa55',
  },
  {
    id: 'zenith',
    name: 'Caldera Peak',
    minY: 66,
    maxY: 85,
    skyTop: 0x120b18,
    skyMid: 0x2f192d,
    skyHorizon: 0xf29f4b,
    fogColor: 0x8f5634,
    fogDensity: 0.0022,
    sunColor: 0xffde9e,
    sunIntensity: 2.6,
    hemiSky: 0xffce96,
    hemiGround: 0x382018,
    accentHex: '#ffd166',
  },
];

const AURORA_ZONES: ZoneDef[] = [
  {
    id: 'ruins',
    name: 'Frost Terrace',
    minY: -20,
    maxY: 24,
    skyTop: 0x0b1c36,
    skyMid: 0x1a426e,
    skyHorizon: 0x5ea4ba,
    fogColor: 0x457c9c,
    fogDensity: 0.0024,
    sunColor: 0xd4f4ff,
    sunIntensity: 2.15,
    hemiSky: 0x7ce6e8,
    hemiGround: 0x28384a,
    accentHex: '#5eead4',
  },
  {
    id: 'foundry',
    name: 'Rime Bridges',
    minY: 24,
    maxY: 48,
    skyTop: 0x09162e,
    skyMid: 0x183c6b,
    skyHorizon: 0x4d92b5,
    fogColor: 0x3b6d90,
    fogDensity: 0.0025,
    sunColor: 0xc2f0ff,
    sunIntensity: 2.25,
    hemiSky: 0x6ae2d8,
    hemiGround: 0x213247,
    accentHex: '#38bdf8',
  },
  {
    id: 'spire',
    name: 'Borealis Arch',
    minY: 48,
    maxY: 72,
    skyTop: 0x081326,
    skyMid: 0x163864,
    skyHorizon: 0x478da8,
    fogColor: 0x346484,
    fogDensity: 0.0023,
    sunColor: 0xbfffea,
    sunIntensity: 2.35,
    hemiSky: 0x64f0c8,
    hemiGround: 0x1f2e42,
    accentHex: '#34d399',
  },
  {
    id: 'zenith',
    name: 'Polar Zenith',
    minY: 72,
    maxY: 92,
    skyTop: 0x060d1c,
    skyMid: 0x132b52,
    skyHorizon: 0x56a8a8,
    fogColor: 0x356c7a,
    fogDensity: 0.002,
    sunColor: 0xd9fff4,
    sunIntensity: 2.5,
    hemiSky: 0x7ef5ce,
    hemiGround: 0x1c2838,
    accentHex: '#a7f3d0',
  },
];

export const SUMMIT_ALTITUDE = 100;

function buildCitadelCourse(): PlatformDef[] {
  const list: PlatformDef[] = [];
  const add = (p: PlatformDef) => list.push(p);

  add({ id: 'start_island', kind: 'island', material: 'travertine', x: 0, y: 0, z: 0, w: 14, h: 5.5, d: 14, decor: 'arch' });
  add({ id: 'r_step_1', kind: 'stone', material: 'travertine', x: 0, y: 1.5, z: -10.5, w: 5.4, h: 1.6, d: 4.4, decor: 'flag' });
  add({ id: 'r_step_2', kind: 'stone', material: 'terracotta', x: 3.4, y: 3.2, z: -16.8, w: 4.8, h: 1.4, d: 4.4 });
  add({ id: 'r_plank_1', kind: 'plank', material: 'timber', x: 8.6, y: 4.9, z: -21.2, w: 7.4, h: 0.65, d: 2.8, rotY: -0.35 });
  add({ id: 'r_island_1', kind: 'island', material: 'travertine', x: 13.8, y: 6.7, z: -17.4, w: 6.8, h: 3.2, d: 6.4, decor: 'tree' });
  add({ id: 'r_bounce_1', kind: 'bounce', material: 'bounce', x: 14.5, y: 7.3, z: -11.4, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 19.6 });
  add({ id: 'r_upper_1', kind: 'island', material: 'travertine', x: 14.2, y: 12.6, z: -5.4, w: 7.2, h: 3.0, d: 6.2, decor: 'pillar', viaBounce: true });
  add({ id: 'r_crumble_1', kind: 'crumble', material: 'terracotta', x: 11.2, y: 14.4, z: 1.6, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'r_crumble_2', kind: 'crumble', material: 'terracotta', x: 7.2, y: 16.2, z: 7.4, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'r_stone_3', kind: 'stone', material: 'travertine', x: 1.2, y: 18.0, z: 11.6, w: 5.6, h: 1.8, d: 4.8, decor: 'lamp' });
  add({ id: 'r_plank_2', kind: 'plank', material: 'timber', x: -5.8, y: 19.8, z: 11.8, w: 6.6, h: 0.65, d: 2.5 });
  add({ id: 'r_stone_4', kind: 'stone', material: 'travertine', x: -11.6, y: 21.6, z: 8.6, w: 5.2, h: 2.0, d: 5.0 });
  add({ id: 'r_move_1', kind: 'moving', material: 'timber', x: -13.6, y: 23.6, z: 0.6, w: 4.2, h: 0.7, d: 4.2, moving: { axis: 'z', amplitude: 3.0, speed: 1.1, phase: 0 } });
  add({ id: 'r_stone_5', kind: 'island', material: 'travertine', x: -13.4, y: 25.4, z: -7.8, w: 6.2, h: 3.2, d: 6.0, decor: 'crate' });
  add({ id: 'r_beam_1', kind: 'beam', material: 'timber', x: -9.8, y: 27.2, z: -13.6, w: 6.2, h: 0.6, d: 1.9, rotY: 0.45 });
  add({ id: 'r_stone_6', kind: 'stone', material: 'terracotta', x: -4.2, y: 29.0, z: -16.4, w: 4.8, h: 1.4, d: 4.6 });
  add({ id: 'r_bounce_2', kind: 'bounce', material: 'bounce', x: 1.4, y: 30.2, z: -17.2, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 20.2 });
  add({ id: 'r_stone_7', kind: 'stone', material: 'travertine', x: 6.2, y: 35.8, z: -14.8, w: 5.8, h: 1.8, d: 5.4, viaBounce: true, decor: 'pillar' });
  add({ id: 'r_move_2', kind: 'moving', material: 'copper', x: 9.8, y: 38.0, z: -8.6, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'y', amplitude: 1.6, speed: 1.25, phase: 0.6 } });
  add({ id: 'cp_foundry', kind: 'checkpoint', material: 'travertine', x: 9.6, y: 41.2, z: -1.4, w: 8.6, h: 3.6, d: 8.4, checkpointIndex: 1, checkpointLabel: 'Amber Foundry', decor: 'flag' });

  add({ id: 'f_cont_1', kind: 'container', material: 'steel', x: 6.2, y: 43.0, z: 6.8, w: 3.6, h: 2.6, d: 6.8, colorTint: 0xc2543d, rotY: -0.22 });
  add({ id: 'f_cont_2', kind: 'container', material: 'steel', x: 1.6, y: 45.0, z: 12.6, w: 6.6, h: 2.6, d: 3.4, colorTint: 0x3b6e8c });
  add({ id: 'f_beam_1', kind: 'beam', material: 'copper', x: -5.2, y: 46.8, z: 12.2, w: 6.0, h: 0.7, d: 1.85 });
  add({ id: 'f_plat_1', kind: 'stone', material: 'copper', x: -11.4, y: 48.6, z: 9.2, w: 5.2, h: 1.2, d: 5.2, decor: 'crate' });
  add({ id: 'f_rot_1', kind: 'rotating', material: 'copper', x: -13.2, y: 50.4, z: 1.2, w: 11.4, h: 0.75, d: 11.4, rotating: { speed: 0.42, phase: 0.3, length: 11.6, width: 2.35, height: 0.65, arms: 2 } });
  add({ id: 'f_plat_2', kind: 'island', material: 'steel', x: -12.6, y: 52.2, z: -7.4, w: 6.0, h: 2.4, d: 5.8, decor: 'lamp' });
  add({ id: 'f_bounce_1', kind: 'bounce', material: 'bounce', x: -8.0, y: 53.0, z: -11.8, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 20.5 });
  add({ id: 'f_cont_3', kind: 'container', material: 'steel', x: -2.4, y: 58.6, z: -14.8, w: 6.8, h: 2.6, d: 3.6, colorTint: 0xd08e3a, viaBounce: true });
  add({ id: 'f_crumble_1', kind: 'crumble', material: 'terracotta', x: 4.8, y: 60.4, z: -15.0, w: 3.6, h: 0.8, d: 3.6 });
  add({ id: 'f_crumble_2', kind: 'crumble', material: 'terracotta', x: 10.2, y: 62.2, z: -12.4, w: 3.6, h: 0.8, d: 3.6 });
  add({ id: 'f_plat_3', kind: 'stone', material: 'copper', x: 12.6, y: 64.0, z: -6.2, w: 5.4, h: 1.4, d: 5.4, decor: 'pillar' });
  add({ id: 'f_move_1', kind: 'moving', material: 'steel', x: 12.0, y: 66.2, z: 1.2, w: 4.0, h: 0.7, d: 4.0, moving: { axis: 'x', amplitude: 2.8, speed: 1.2, phase: 0.4 } });
  add({ id: 'f_beam_2', kind: 'beam', material: 'copper', x: 8.8, y: 68.0, z: 7.4, w: 2.0, h: 0.65, d: 6.4, rotY: 0.3 });
  add({ id: 'f_cont_4', kind: 'container', material: 'steel', x: 3.8, y: 69.8, z: 11.4, w: 6.2, h: 2.5, d: 3.5, colorTint: 0x45755e });
  add({ id: 'f_move_2', kind: 'moving', material: 'copper', x: -3.4, y: 72.2, z: 10.6, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'y', amplitude: 2.0, speed: 1.15, phase: 1.2 } });
  add({ id: 'f_bounce_2', kind: 'bounce', material: 'bounce', x: -8.8, y: 74.6, z: 6.8, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 20.6 });
  add({ id: 'f_plat_4', kind: 'stone', material: 'copper', x: -10.8, y: 80.6, z: 0.8, w: 5.8, h: 1.6, d: 5.6, viaBounce: true, decor: 'lamp' });
  add({ id: 'cp_spire', kind: 'checkpoint', material: 'marble', x: -9.6, y: 83.2, z: -7.8, w: 8.8, h: 3.6, d: 8.8, checkpointIndex: 2, checkpointLabel: 'Cloud Spire', decor: 'flag' });

  add({ id: 's_marble_1', kind: 'marble', material: 'marble', x: -3.6, y: 85.0, z: -13.6, w: 4.8, h: 1.8, d: 4.6, decor: 'ring' });
  add({ id: 's_crumble_1', kind: 'crumble', material: 'marble', x: 2.6, y: 86.8, z: -15.6, w: 3.6, h: 0.8, d: 3.6 });
  add({ id: 's_beam_1', kind: 'beam', material: 'steel', x: 8.2, y: 88.6, z: -13.6, w: 5.8, h: 0.65, d: 1.8, rotY: -0.45 });
  add({ id: 's_bounce_1', kind: 'bounce', material: 'bounce', x: 11.8, y: 90.0, z: -8.6, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 20.6 });
  add({ id: 's_marble_2', kind: 'marble', material: 'marble', x: 12.6, y: 95.8, z: -2.2, w: 5.8, h: 2.2, d: 5.8, viaBounce: true, decor: 'pillar' });
  add({ id: 's_rot_1', kind: 'rotating', material: 'marble', x: 9.8, y: 97.6, z: 6.2, w: 11.6, h: 0.7, d: 11.6, rotating: { speed: -0.46, phase: 0.2, length: 11.8, width: 2.2, height: 0.65, arms: 4 } });
  add({ id: 's_marble_3', kind: 'marble', material: 'marble', x: 2.8, y: 99.4, z: 10.8, w: 5.2, h: 1.8, d: 4.8 });
  add({ id: 's_move_1', kind: 'moving', material: 'steel', x: -4.2, y: 101.4, z: 10.4, w: 3.9, h: 0.7, d: 3.9, moving: { axis: 'z', amplitude: 2.8, speed: 1.35, phase: 0.9 } });
  add({ id: 's_crumble_2', kind: 'crumble', material: 'obsidian', x: -10.2, y: 103.2, z: 7.4, w: 3.5, h: 0.8, d: 3.5 });
  add({ id: 's_marble_4', kind: 'marble', material: 'marble', x: -11.8, y: 105.2, z: 0.8, w: 5.4, h: 2.0, d: 5.2, decor: 'lamp' });
  add({ id: 's_bounce_2', kind: 'bounce', material: 'bounce', x: -10.6, y: 106.2, z: -5.2, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 21.0 });
  add({ id: 's_marble_5', kind: 'marble', material: 'marble', x: -7.6, y: 112.2, z: -10.6, w: 5.6, h: 2.0, d: 5.2, viaBounce: true, decor: 'ring' });
  add({ id: 's_move_2', kind: 'moving', material: 'marble', x: -1.0, y: 114.6, z: -12.6, w: 4.0, h: 0.75, d: 4.0, moving: { axis: 'y', amplitude: 2.0, speed: 1.3, phase: 0.0 } });
  add({ id: 's_beam_2', kind: 'beam', material: 'copper', x: 5.4, y: 117.6, z: -10.8, w: 5.8, h: 0.65, d: 1.85, rotY: -0.32 });
  add({ id: 's_bounce_3', kind: 'bounce', material: 'bounce', x: 10.2, y: 119.0, z: -6.4, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 21.0 });
  add({ id: 'cp_zenith', kind: 'checkpoint', material: 'obsidian', x: 9.6, y: 125.0, z: 0.4, w: 8.6, h: 3.6, d: 8.6, viaBounce: true, checkpointIndex: 3, checkpointLabel: 'Solar Zenith', decor: 'flag' });

  add({ id: 'z_obs_1', kind: 'marble', material: 'obsidian', x: 5.2, y: 126.8, z: 7.4, w: 4.6, h: 1.6, d: 4.6, decor: 'lamp' });
  add({ id: 'z_crumble_1', kind: 'crumble', material: 'obsidian', x: -0.6, y: 128.6, z: 10.2, w: 3.4, h: 0.8, d: 3.4 });
  add({ id: 'z_rot_1', kind: 'rotating', material: 'copper', x: -7.2, y: 130.6, z: 6.4, w: 10.8, h: 0.7, d: 10.8, rotating: { speed: 0.5, phase: 0.5, length: 11.0, width: 2.1, height: 0.65, arms: 2 } });
  add({ id: 'z_marble_1', kind: 'marble', material: 'marble', x: -9.8, y: 132.4, z: -1.6, w: 5.0, h: 1.8, d: 5.0, decor: 'pillar' });
  add({ id: 'z_move_1', kind: 'moving', material: 'obsidian', x: -6.8, y: 134.8, z: -8.4, w: 3.9, h: 0.75, d: 3.9, moving: { axis: 'x', amplitude: 2.4, speed: 1.4, phase: 0.3 } });
  add({ id: 'z_bounce_1', kind: 'bounce', material: 'bounce', x: -1.2, y: 136.4, z: -11.4, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 21.6 });
  add({ id: 'z_obs_2', kind: 'marble', material: 'obsidian', x: 4.8, y: 142.8, z: -9.2, w: 5.2, h: 1.8, d: 5.0, viaBounce: true, decor: 'ring' });
  add({ id: 'z_crumble_2', kind: 'crumble', material: 'marble', x: 7.4, y: 144.8, z: -3.2, w: 3.5, h: 0.8, d: 3.5 });
  add({ id: 'z_beam_1', kind: 'beam', material: 'copper', x: 4.4, y: 146.8, z: 2.4, w: 5.4, h: 0.65, d: 1.85, rotY: 0.72 });
  add({ id: 'z_bounce_2', kind: 'bounce', material: 'bounce', x: 0.2, y: 148.2, z: 6.4, w: 3.4, h: 0.55, d: 3.4, bounceVelocity: 22.0 });
  add({ id: 'z_move_2', kind: 'moving', material: 'marble', x: 0, y: 155.2, z: 7.4, w: 5.0, h: 0.75, d: 5.0, viaBounce: true, moving: { axis: 'y', amplitude: 1.0, speed: 1.15, phase: 0 } });
  add({ id: 'z_final_step_1', kind: 'marble', material: 'marble', x: 0, y: 157.8, z: 4.8, w: 6.2, h: 1.2, d: 2.8 });
  add({ id: 'summit_sanctuary', kind: 'summit', material: 'marble', x: 0, y: 160, z: -2.6, w: 13.0, h: 4.4, d: 13.0, decor: 'astrolabe' });

  return list;
}

/**
 * Procedural reachability-guaranteed vertical spire builder for alternate locations.
 * Produces varied containers, rotating turbines, crumbling slabs, bounce chains, and checkpoints.
 */
function buildVolcanicCourse(): PlatformDef[] {
  const list: PlatformDef[] = [];
  const add = (p: PlatformDef) => list.push(p);

  add({ id: 'start_island', kind: 'island', material: 'obsidian', x: 0, y: 0, z: 0, w: 14, h: 5.5, d: 14, decor: 'arch' });
  add({ id: 'v_step_1', kind: 'stone', material: 'obsidian', x: 0, y: 1.6, z: -10.2, w: 5.4, h: 1.8, d: 4.6, decor: 'lamp' });
  add({ id: 'v_beam_1', kind: 'beam', material: 'copper', x: -4.8, y: 3.4, z: -15.4, w: 6.2, h: 0.7, d: 1.9, rotY: 0.55 });
  add({ id: 'v_cont_1', kind: 'container', material: 'steel', x: -10.2, y: 5.4, z: -12.6, w: 6.4, h: 2.6, d: 3.4, colorTint: 0x9c3224 });
  add({ id: 'v_bounce_1', kind: 'bounce', material: 'bounce', x: -13.2, y: 6.8, z: -6.8, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 20.6 });
  add({ id: 'v_obs_1', kind: 'island', material: 'obsidian', x: -12.0, y: 13.0, z: 0.4, w: 6.6, h: 3.0, d: 6.4, viaBounce: true, decor: 'ring' });
  add({ id: 'v_rot_1', kind: 'rotating', material: 'copper', x: -6.2, y: 14.9, z: 9.2, w: 11.4, h: 0.75, d: 11.4, rotating: { speed: 0.48, phase: 0.2, length: 11.6, width: 2.25, height: 0.65, arms: 2 } });
  add({ id: 'v_crumble_1', kind: 'crumble', material: 'terracotta', x: 1.8, y: 16.8, z: 12.2, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'v_cont_2', kind: 'container', material: 'steel', x: 8.2, y: 18.8, z: 10.6, w: 6.6, h: 2.5, d: 3.5, colorTint: 0xb85828 });
  add({ id: 'v_move_1', kind: 'moving', material: 'copper', x: 12.2, y: 21.0, z: 4.2, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'z', amplitude: 2.8, speed: 1.3, phase: 0 } });
  add({ id: 'v_bounce_2', kind: 'bounce', material: 'bounce', x: 12.4, y: 23.0, z: -3.2, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 21.2 });
  add({ id: 'v_obs_2', kind: 'stone', material: 'obsidian', x: 10.4, y: 29.6, z: -9.8, w: 5.8, h: 2.0, d: 5.4, viaBounce: true, decor: 'lamp' });
  add({ id: 'v_crumble_2', kind: 'crumble', material: 'terracotta', x: 4.6, y: 31.6, z: -13.2, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'v_beam_2', kind: 'beam', material: 'copper', x: -2.0, y: 33.6, z: -13.0, w: 6.0, h: 0.7, d: 1.9 });
  add({ id: 'v_cp_1', kind: 'checkpoint', material: 'obsidian', x: -7.8, y: 36.0, z: -9.4, w: 8.6, h: 3.4, d: 8.6, checkpointIndex: 1, checkpointLabel: 'Smelter Stack', decor: 'flag' });

  add({ id: 'v_cont_3', kind: 'container', material: 'steel', x: -11.4, y: 38.2, z: -1.4, w: 3.6, h: 2.6, d: 6.6, colorTint: 0x5c342e });
  add({ id: 'v_bounce_3', kind: 'bounce', material: 'bounce', x: -10.8, y: 39.8, z: 5.8, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 21.4 });
  add({ id: 'v_obs_3', kind: 'island', material: 'copper', x: -5.8, y: 46.6, z: 10.6, w: 6.4, h: 2.4, d: 6.0, viaBounce: true, decor: 'pillar' });
  add({ id: 'v_move_2', kind: 'moving', material: 'steel', x: 1.8, y: 49.0, z: 12.2, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'x', amplitude: 2.4, speed: 1.35, phase: 0.5 } });
  add({ id: 'v_rot_2', kind: 'rotating', material: 'copper', x: 9.6, y: 51.4, z: 8.4, w: 11.4, h: 0.75, d: 11.4, rotating: { speed: -0.5, phase: 0.1, length: 11.6, width: 2.2, height: 0.65, arms: 4 } });
  add({ id: 'v_crumble_3', kind: 'crumble', material: 'obsidian', x: 12.2, y: 53.6, z: 0.2, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'v_bounce_4', kind: 'bounce', material: 'bounce', x: 11.2, y: 55.6, z: -6.4, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 21.6 });
  add({ id: 'v_obs_4', kind: 'stone', material: 'obsidian', x: 6.8, y: 62.6, z: -11.4, w: 5.8, h: 2.0, d: 5.4, viaBounce: true, decor: 'ring' });
  add({ id: 'v_beam_3', kind: 'beam', material: 'copper', x: 0.2, y: 64.8, z: -12.8, w: 6.0, h: 0.65, d: 1.85 });
  add({ id: 'v_move_3', kind: 'moving', material: 'copper', x: -6.6, y: 67.2, z: -10.8, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'y', amplitude: 1.4, speed: 1.2, phase: 0.7 } });
  add({ id: 'v_cp_2', kind: 'checkpoint', material: 'copper', x: -9.8, y: 70.0, z: -3.2, w: 8.6, h: 3.6, d: 8.6, checkpointIndex: 2, checkpointLabel: 'Cinder Crown', decor: 'flag' });

  add({ id: 'v_crumble_4', kind: 'crumble', material: 'terracotta', x: -9.6, y: 72.2, z: 4.8, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'v_cont_4', kind: 'container', material: 'steel', x: -4.2, y: 74.4, z: 10.6, w: 6.4, h: 2.5, d: 3.4, colorTint: 0xc2543d });
  add({ id: 'v_bounce_5', kind: 'bounce', material: 'bounce', x: 2.8, y: 76.0, z: 11.4, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 21.8 });
  add({ id: 'v_obs_5', kind: 'stone', material: 'obsidian', x: 8.8, y: 83.4, z: 8.6, w: 5.8, h: 2.0, d: 5.6, viaBounce: true, decor: 'lamp' });
  add({ id: 'v_rot_3', kind: 'rotating', material: 'copper', x: 10.8, y: 85.8, z: -0.2, w: 11.0, h: 0.75, d: 11.0, rotating: { speed: 0.54, phase: 0.4, length: 11.2, width: 2.15, height: 0.65, arms: 2 } });
  add({ id: 'v_crumble_5', kind: 'crumble', material: 'obsidian', x: 7.4, y: 88.2, z: -8.6, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'v_bounce_6', kind: 'bounce', material: 'bounce', x: 1.4, y: 90.0, z: -11.4, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 21.8 });
  add({ id: 'v_obs_6', kind: 'island', material: 'obsidian', x: -4.8, y: 97.4, z: -10.2, w: 6.0, h: 2.2, d: 5.8, viaBounce: true, decor: 'ring' });
  add({ id: 'v_move_4', kind: 'moving', material: 'copper', x: -9.8, y: 100.0, z: -4.2, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'z', amplitude: 2.4, speed: 1.35, phase: 0.2 } });
  add({ id: 'v_cp_3', kind: 'checkpoint', material: 'obsidian', x: -8.8, y: 102.6, z: 3.8, w: 8.6, h: 3.6, d: 8.6, checkpointIndex: 3, checkpointLabel: 'Caldera Peak', decor: 'flag' });

  add({ id: 'v_beam_4', kind: 'beam', material: 'copper', x: -2.4, y: 104.8, z: 8.8, w: 5.8, h: 0.7, d: 1.9, rotY: -0.35 });
  add({ id: 'v_bounce_7', kind: 'bounce', material: 'bounce', x: 4.0, y: 106.4, z: 9.8, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 22.0 });
  add({ id: 'v_obs_7', kind: 'stone', material: 'copper', x: 8.6, y: 114.0, z: 5.4, w: 5.8, h: 2.0, d: 5.4, viaBounce: true, decor: 'lamp' });
  add({ id: 'v_crumble_6', kind: 'crumble', material: 'terracotta', x: 8.4, y: 116.4, z: -1.6, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'v_move_5', kind: 'moving', material: 'obsidian', x: 4.6, y: 118.8, z: -7.4, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'x', amplitude: 2.0, speed: 1.3, phase: 0 } });
  add({ id: 'v_bounce_8', kind: 'bounce', material: 'bounce', x: 0.2, y: 120.4, z: -9.8, w: 3.4, h: 0.55, d: 3.4, bounceVelocity: 22.6 });
  add({ id: 'v_final_1', kind: 'marble', material: 'copper', x: 0, y: 128.4, z: -5.8, w: 5.8, h: 1.4, d: 4.8, viaBounce: true });
  add({ id: 'v_final_2', kind: 'marble', material: 'obsidian', x: 0, y: 131.0, z: -1.2, w: 5.8, h: 1.4, d: 3.6 });
  add({ id: 'v_final_3', kind: 'marble', material: 'copper', x: 0, y: 133.4, z: 2.8, w: 6.2, h: 1.2, d: 3.2 });
  add({ id: 'summit_sanctuary', kind: 'summit', material: 'obsidian', x: 0, y: 136, z: -3.2, w: 13.0, h: 4.4, d: 13.0, decor: 'astrolabe' });

  return list;
}

function buildAuroraCourse(): PlatformDef[] {
  const list: PlatformDef[] = [];
  const add = (p: PlatformDef) => list.push(p);

  add({ id: 'start_island', kind: 'island', material: 'marble', x: 0, y: 0, z: 0, w: 14, h: 5.5, d: 14, decor: 'arch' });
  add({ id: 'a_step_1', kind: 'marble', material: 'marble', x: 0, y: 1.6, z: -10.0, w: 5.4, h: 1.6, d: 4.6, decor: 'ring' });
  add({ id: 'a_move_1', kind: 'moving', material: 'marble', x: 4.8, y: 3.8, z: -15.4, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'x', amplitude: 2.2, speed: 1.15, phase: 0 } });
  add({ id: 'a_marble_1', kind: 'marble', material: 'obsidian', x: 10.6, y: 6.0, z: -13.0, w: 5.4, h: 2.0, d: 5.2, decor: 'lamp' });
  add({ id: 'a_bounce_1', kind: 'bounce', material: 'bounce', x: 12.2, y: 7.4, z: -6.4, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 21.0 });
  add({ id: 'a_marble_2', kind: 'island', material: 'marble', x: 11.4, y: 14.2, z: 0.8, w: 6.6, h: 2.8, d: 6.2, viaBounce: true, decor: 'pillar' });
  add({ id: 'a_crumble_1', kind: 'crumble', material: 'marble', x: 6.8, y: 16.4, z: 7.2, w: 3.6, h: 0.8, d: 3.6 });
  add({ id: 'a_rot_1', kind: 'rotating', material: 'marble', x: -0.6, y: 18.6, z: 10.2, w: 11.6, h: 0.7, d: 11.6, rotating: { speed: 0.44, phase: 0.3, length: 11.8, width: 2.3, height: 0.65, arms: 4 } });
  add({ id: 'a_beam_1', kind: 'beam', material: 'steel', x: -8.8, y: 20.8, z: 9.2, w: 6.2, h: 0.65, d: 1.9, rotY: 0.4 });
  add({ id: 'a_marble_3', kind: 'marble', material: 'obsidian', x: -12.8, y: 23.0, z: 3.2, w: 5.2, h: 2.0, d: 5.0, decor: 'ring' });
  add({ id: 'a_bounce_2', kind: 'bounce', material: 'bounce', x: -12.6, y: 24.4, z: -3.8, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 21.2 });
  add({ id: 'a_marble_4', kind: 'marble', material: 'marble', x: -9.6, y: 31.4, z: -9.8, w: 6.0, h: 2.0, d: 5.6, viaBounce: true, decor: 'lamp' });
  add({ id: 'a_crumble_2', kind: 'crumble', material: 'obsidian', x: -3.2, y: 33.6, z: -12.6, w: 3.6, h: 0.8, d: 3.6 });
  add({ id: 'a_move_2', kind: 'moving', material: 'marble', x: 3.2, y: 35.8, z: -11.4, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'y', amplitude: 1.2, speed: 1.15, phase: 0 } });
  add({ id: 'a_cp_1', kind: 'checkpoint', material: 'marble', x: 8.6, y: 38.4, z: -6.4, w: 8.8, h: 3.6, d: 8.8, checkpointIndex: 1, checkpointLabel: 'Rime Bridges', decor: 'flag' });

  add({ id: 'a_beam_2', kind: 'beam', material: 'steel', x: 10.6, y: 40.6, z: 2.2, w: 2.0, h: 0.65, d: 6.4 });
  add({ id: 'a_bounce_3', kind: 'bounce', material: 'bounce', x: 9.2, y: 42.2, z: 8.8, w: 3.2, h: 0.55, d: 3.2, bounceVelocity: 21.4 });
  add({ id: 'a_marble_5', kind: 'marble', material: 'obsidian', x: 4.0, y: 49.4, z: 12.2, w: 5.6, h: 2.0, d: 5.4, viaBounce: true, decor: 'ring' });
  add({ id: 'a_move_3', kind: 'moving', material: 'steel', x: -3.4, y: 51.8, z: 11.4, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'z', amplitude: 2.4, speed: 1.35, phase: 0.6 } });
  add({ id: 'a_crumble_3', kind: 'crumble', material: 'marble', x: -9.8, y: 54.0, z: 8.2, w: 3.6, h: 0.8, d: 3.6 });
  add({ id: 'a_rot_2', kind: 'rotating', material: 'marble', x: -11.8, y: 56.4, z: -0.2, w: 11.4, h: 0.75, d: 11.4, rotating: { speed: -0.48, phase: 0.2, length: 11.6, width: 2.2, height: 0.65, arms: 2 } });
  add({ id: 'a_marble_6', kind: 'marble', material: 'marble', x: -9.8, y: 58.6, z: -9.2, w: 5.6, h: 2.2, d: 5.4, decor: 'pillar' });
  add({ id: 'a_bounce_4', kind: 'bounce', material: 'bounce', x: -4.2, y: 60.2, z: -12.6, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 21.6 });
  add({ id: 'a_marble_7', kind: 'marble', material: 'obsidian', x: 2.4, y: 67.6, z: -12.4, w: 5.8, h: 2.0, d: 5.6, viaBounce: true, decor: 'lamp' });
  add({ id: 'a_crumble_4', kind: 'crumble', material: 'marble', x: 8.4, y: 70.0, z: -9.2, w: 3.6, h: 0.8, d: 3.6 });
  add({ id: 'a_move_4', kind: 'moving', material: 'marble', x: 10.6, y: 72.4, z: -2.2, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'y', amplitude: 1.5, speed: 1.25, phase: 0.3 } });
  add({ id: 'a_cp_2', kind: 'checkpoint', material: 'obsidian', x: 8.6, y: 75.2, z: 5.8, w: 8.8, h: 3.6, d: 8.8, checkpointIndex: 2, checkpointLabel: 'Borealis Arch', decor: 'flag' });

  add({ id: 'a_marble_8', kind: 'marble', material: 'marble', x: 2.0, y: 77.6, z: 11.4, w: 5.2, h: 1.8, d: 5.0, decor: 'ring' });
  add({ id: 'a_bounce_5', kind: 'bounce', material: 'bounce', x: -4.2, y: 79.2, z: 11.6, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 22.0 });
  add({ id: 'a_marble_9', kind: 'marble', material: 'obsidian', x: -9.6, y: 86.8, z: 8.2, w: 5.8, h: 2.2, d: 5.6, viaBounce: true, decor: 'pillar' });
  add({ id: 'a_beam_3', kind: 'beam', material: 'steel', x: -11.4, y: 89.2, z: 1.2, w: 2.0, h: 0.65, d: 6.4 });
  add({ id: 'a_rot_3', kind: 'rotating', material: 'marble', x: -9.4, y: 91.6, z: -7.2, w: 11.4, h: 0.7, d: 11.4, rotating: { speed: 0.5, phase: 0.5, length: 11.6, width: 2.2, height: 0.65, arms: 4 } });
  add({ id: 'a_crumble_5', kind: 'crumble', material: 'obsidian', x: -2.0, y: 94.0, z: -11.6, w: 3.6, h: 0.85, d: 3.6 });
  add({ id: 'a_bounce_6', kind: 'bounce', material: 'bounce', x: 4.2, y: 95.8, z: -11.6, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 22.0 });
  add({ id: 'a_marble_10', kind: 'marble', material: 'marble', x: 9.2, y: 103.6, z: -8.0, w: 5.8, h: 2.2, d: 5.4, viaBounce: true, decor: 'lamp' });
  add({ id: 'a_move_5', kind: 'moving', material: 'steel', x: 10.2, y: 106.0, z: -0.6, w: 4.2, h: 0.75, d: 4.2, moving: { axis: 'x', amplitude: 2.2, speed: 1.35, phase: 0 } });
  add({ id: 'a_cp_3', kind: 'checkpoint', material: 'marble', x: 7.4, y: 108.6, z: 6.4, w: 8.6, h: 3.6, d: 8.6, checkpointIndex: 3, checkpointLabel: 'Polar Zenith', decor: 'flag' });

  add({ id: 'a_crumble_6', kind: 'crumble', material: 'marble', x: 1.4, y: 111.0, z: 10.4, w: 3.6, h: 0.8, d: 3.6 });
  add({ id: 'a_bounce_7', kind: 'bounce', material: 'bounce', x: -4.4, y: 112.8, z: 10.2, w: 3.3, h: 0.55, d: 3.3, bounceVelocity: 22.4 });
  add({ id: 'a_marble_11', kind: 'marble', material: 'obsidian', x: -8.4, y: 120.8, z: 5.6, w: 5.8, h: 2.0, d: 5.6, viaBounce: true, decor: 'ring' });
  add({ id: 'a_beam_4', kind: 'beam', material: 'steel', x: -7.4, y: 123.2, z: -1.4, w: 2.0, h: 0.65, d: 6.2, rotY: 0.28 });
  add({ id: 'a_bounce_8', kind: 'bounce', material: 'bounce', x: -3.2, y: 125.0, z: -6.8, w: 3.4, h: 0.55, d: 3.4, bounceVelocity: 22.4 });
  add({ id: 'a_final_1', kind: 'marble', material: 'marble', x: 0, y: 133.2, z: -4.2, w: 5.8, h: 1.4, d: 4.8, viaBounce: true });
  add({ id: 'a_final_2', kind: 'marble', material: 'obsidian', x: 0, y: 136.0, z: 1.0, w: 5.8, h: 1.4, d: 3.6 });
  add({ id: 'a_final_3', kind: 'marble', material: 'marble', x: 0, y: 138.6, z: 5.0, w: 6.2, h: 1.2, d: 3.0 });
  add({ id: 'a_final_4', kind: 'marble', material: 'obsidian', x: 0, y: 141.4, z: 4.2, w: 6.0, h: 1.2, d: 3.2 });
  add({ id: 'a_final_5', kind: 'marble', material: 'marble', x: 0, y: 144.2, z: 2.8, w: 6.2, h: 1.2, d: 3.0 });
  add({ id: 'summit_sanctuary', kind: 'summit', material: 'marble', x: 0, y: 147, z: -3.2, w: 13.0, h: 4.4, d: 13.0, decor: 'astrolabe' });

  return list;
}

/**
 * Tightens horizontal distance and vertical step height across a course so every jump
 * sits comfortably inside casual (non-sprint) reach with generous landing footprints.
 */
function tightenCourse(raw: PlatformDef[], targetSummit: number): PlatformDef[] {
  const maxRawY = Math.max(1, ...raw.map((p) => p.y));
  const yScale = targetSummit / maxRawY;
  const hScale = 0.78;

  const result: PlatformDef[] = raw.map((p, idx) => {
    if (idx === 0) return { ...p };
    const isNarrow = p.kind === 'beam' || p.kind === 'plank';
    const w =
      p.kind === 'island' || p.kind === 'checkpoint' || p.kind === 'summit' || p.kind === 'rotating'
        ? p.w
        : isNarrow
          ? Math.max(p.w, 2.3)
          : Math.max(p.w, 4.1);
    const d =
      p.kind === 'island' || p.kind === 'checkpoint' || p.kind === 'summit' || p.kind === 'rotating'
        ? p.d
        : isNarrow
          ? Math.max(p.d, 2.3)
          : Math.max(p.d, 4.1);

    const next: PlatformDef = {
      ...p,
      x: Math.round(p.x * hScale * 100) / 100,
      y: Math.round(p.y * yScale * 100) / 100,
      z: Math.round(p.z * hScale * 100) / 100,
      w,
      d,
    };

    if (p.moving) {
      next.moving = {
        ...p.moving,
        amplitude:
          p.moving.axis === 'y'
            ? Math.round(Math.min(1.0, p.moving.amplitude * 0.6) * 100) / 100
            : Math.round(p.moving.amplitude * 0.68 * 100) / 100,
        speed: Math.round(p.moving.speed * 0.85 * 100) / 100,
      };
    }

    if (p.kind === 'bounce' && p.bounceVelocity) {
      next.bounceVelocity = Math.max(17.8, Math.round((p.bounceVelocity - 1.2) * 10) / 10);
    }

    return next;
  });

  // Bring the very first jump invitingly close to the opening arch before checking rises/gaps
  if (result.length > 1) {
    result[1].x = 0;
    result[1].z = -8.4;
    result[1].y = 1.2;
  }

  // Pull any consecutive pair slightly closer if still wide & ensure clean rise caps
  for (let i = 1; i < result.length; i++) {
    const prev = result[i - 1];
    const curr = result[i];
    if (curr.kind === 'summit') {
      curr.y = targetSummit;
      // Ensure clean forward approach step onto summit
      if (prev.z - curr.z < 5.0 && Math.abs(prev.x - curr.x) < 3.0) {
        prev.z = Math.round((curr.z + 6.4) * 100) / 100;
      }
      // Walk backwards from summit so lagging capped steps ramp smoothly to targetSummit
      let j = i - 1;
      while (j >= 1) {
        const nextStep = result[j + 1];
        const step = result[j];
        const stepMax = nextStep.viaBounce ? 4.2 : 1.65;
        if (nextStep.y - step.y > stepMax) {
          step.y = Math.round((nextStep.y - stepMax) * 100) / 100;
          j--;
        } else {
          break;
        }
      }
      continue;
    }
    const maxRise = curr.viaBounce ? 4.4 : 1.75;
    if (curr.y - prev.y > maxRise) {
      curr.y = Math.round((prev.y + maxRise) * 100) / 100;
    }
  }

  // Spread any tightly stacked final marble steps in Frost Sanctum cleanly so player never bumps head
  for (let i = 1; i < result.length - 1; i++) {
    const prev = result[i - 1];
    const curr = result[i];
    if (Math.hypot(curr.x - prev.x, curr.z - prev.z) < 2.2 && curr.y - prev.y > 1.2) {
      const ang = i * 1.1;
      curr.x = Math.round((prev.x + Math.sin(ang) * 3.8) * 100) / 100;
      curr.z = Math.round((prev.z + Math.cos(ang) * 3.8) * 100) / 100;
    }
  }

  return result;
}

const CITADEL_PLATFORMS = tightenCourse(buildCitadelCourse(), 100);
const VOLCANIC_PLATFORMS = tightenCourse(buildVolcanicCourse(), 85);
const AURORA_PLATFORMS = tightenCourse(buildAuroraCourse(), 92);

export const LOCATIONS: LocationDef[] = [
  {
    id: 'sunlit_citadel',
    name: 'Sunlit Citadel',
    tagline: 'Travertine ruins & cloud seas',
    summitAltitude: 100,
    shaderMode: 'clouds',
    defaultRoom: 'CITADEL',
    accentHex: '#e8bf68',
    seaTopColor: 0xf4f0e8,
    seaDeepColor: 0x99bddb,
    seaEmissiveColor: 0xd9e8f5,
    wispColor: 0xffffff,
    zones: ZONES,
    platforms: CITADEL_PLATFORMS,
  },
  {
    id: 'volcanic_forge',
    name: 'Ember Spire',
    tagline: 'Basalt forge & magma skies',
    summitAltitude: 85,
    shaderMode: 'ember',
    defaultRoom: 'EMBER',
    accentHex: '#f0834a',
    seaTopColor: 0xff8a3d,
    seaDeepColor: 0x45140c,
    seaEmissiveColor: 0xd94e1f,
    wispColor: 0xffb36b,
    zones: VOLCANIC_ZONES,
    platforms: VOLCANIC_PLATFORMS,
  },
  {
    id: 'aurora_glacier',
    name: 'Frost Sanctum',
    tagline: 'Polar marble & aurora curtains',
    summitAltitude: 92,
    shaderMode: 'aurora',
    defaultRoom: 'FROST',
    accentHex: '#5eead4',
    seaTopColor: 0x8be9df,
    seaDeepColor: 0x163858,
    seaEmissiveColor: 0x268ca8,
    wispColor: 0xbfffea,
    zones: AURORA_ZONES,
    platforms: AURORA_PLATFORMS,
  },
];

export const LOCATIONS_BY_ID: Record<LocationId, LocationDef> = {
  sunlit_citadel: LOCATIONS[0],
  volcanic_forge: LOCATIONS[1],
  aurora_glacier: LOCATIONS[2],
};

export function getLocation(id: LocationId): LocationDef {
  return LOCATIONS_BY_ID[id] ?? LOCATIONS[0];
}

export function getZoneForY(y: number, locationId: LocationId = 'sunlit_citadel'): ZoneDef {
  const zones = getLocation(locationId).zones;
  for (let i = zones.length - 1; i >= 0; i--) {
    if (y >= zones[i].minY) return zones[i];
  }
  return zones[0];
}

// Backwards-compatible exports for existing callers/tests
export const LEVEL_PLATFORMS: PlatformDef[] = LOCATIONS[0].platforms;
export const CHECKPOINTS = LEVEL_PLATFORMS.filter((p) => p.kind === 'checkpoint').sort(
  (a, b) => (a.checkpointIndex ?? 0) - (b.checkpointIndex ?? 0),
);
