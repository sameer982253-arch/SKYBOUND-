import type { LocationDef, LocationId, MaterialId, PlatformDef, ZoneDef } from './types';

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
  const hScale = 0.82;

  const result: PlatformDef[] = raw.map((p, idx) => {
    if (idx === 0) {
      // Double-spacious start terrace while keeping thickness h untouched
      return {
        ...p,
        w: Math.round(p.w * 1.42 * 100) / 100,
        d: Math.round(p.d * 1.42 * 100) / 100,
      };
    }
    const isNarrow = p.kind === 'beam' || p.kind === 'plank';
    // Platforms made DOUBLE wide horizontally (NOT thicker — h untouched!)
    const widen = isNarrow ? 1.85 : 1.75;
    const baseW = isNarrow ? Math.max(p.w, 2.2) : Math.max(p.w, 3.8);
    const baseD = isNarrow ? Math.max(p.d, 2.2) : Math.max(p.d, 3.8);

    const w =
      p.kind === 'summit'
        ? Math.round(p.w * 1.35 * 100) / 100
        : p.kind === 'rotating'
          ? p.w
          : Math.round(baseW * (p.kind === 'bounce' ? 1.55 : widen) * 100) / 100;
    const d =
      p.kind === 'summit'
        ? Math.round(p.d * 1.35 * 100) / 100
        : p.kind === 'rotating'
          ? p.d
          : Math.round(baseD * (p.kind === 'bounce' ? 1.55 : widen) * 100) / 100;

    const next: PlatformDef = {
      ...p,
      x: Math.round(p.x * hScale * 100) / 100,
      y: Math.round(p.y * yScale * 100) / 100,
      z: Math.round(p.z * hScale * 100) / 100,
      w,
      d,
      // h intentionally untouched (wider, NOT thicker!)
    };

    if (p.rotating) {
      next.rotating = {
        ...p.rotating,
        width: Math.round(p.rotating.width * 1.65 * 100) / 100,
      };
    }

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
      next.bounceVelocity = Math.max(18.2, Math.round((p.bounceVelocity - 0.8) * 10) / 10);
    }

    return next;
  });

  if (result.length > 1) {
    result[1].x = 0;
    result[1].z = -9.6;
    result[1].y = 1.2;
  }

  for (let i = 1; i < result.length; i++) {
    const prev = result[i - 1];
    const curr = result[i];
    if (curr.kind === 'summit') {
      curr.y = targetSummit;
      if (prev.z - curr.z < 6.0 && Math.abs(prev.x - curr.x) < 4.0) {
        prev.z = Math.round((curr.z + 7.2) * 100) / 100;
      }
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

  for (let i = 1; i < result.length - 1; i++) {
    const prev = result[i - 1];
    const curr = result[i];
    if (Math.hypot(curr.x - prev.x, curr.z - prev.z) < 2.4 && curr.y - prev.y > 1.2) {
      const ang = i * 1.1;
      curr.x = Math.round((prev.x + Math.sin(ang) * 4.6) * 100) / 100;
      curr.z = Math.round((prev.z + Math.cos(ang) * 4.6) * 100) / 100;
    }
  }

  return result;
}

/**
 * Deterministic Megatower Extension: seamlessly appends huge multi-tier spirals
 * packed with EVERY parkour element (boost pads, wind thermal columns, blink slabs,
 * spinning sweepers, sky dash rings, moving lifts, crumbling slabs, wide bridges & checkpoints)
 * while guaranteeing 100% physical reachability on every step.
 */
function buildMegatower(
  baseRaw: PlatformDef[],
  baseTop: number,
  targetSummit: number,
  prefix: string,
  mats: MaterialId[],
  extraCheckpoints: number,
  checkpointNames: string[],
): PlatformDef[] {
  // Keep handcrafted opening up to right before summit, then build massive tower tiers!
  const opening = tightenCourse(baseRaw, baseTop).filter((p) => p.kind !== 'summit');
  const last = opening[opening.length - 1];
  const out: PlatformDef[] = [...opening];

  // Add subtle parkour variety directly inside the opening (wide decks get sweepers or walkable ring platforms!)
  for (let i = 4; i < out.length - 2; i++) {
    const p = out[i];
    if (p.kind === 'stone' || p.kind === 'marble') {
      if (i % 13 === 5 && !p.decor && !p.moving && !p.rotating) {
        p.sweeper = { speed: i % 2 === 0 ? 1.15 : -1.15, length: Math.min(7.5, p.w * 0.9), height: 0.72, phase: i * 0.7 };
      } else if (i % 11 === 3 && !p.decor && !p.moving && !p.rotating) {
        p.decor = 'ring';
      }
    }
  }

  let currX = last.x;
  let currY = last.y;
  let currZ = last.z;
  let angle = Math.atan2(currX, currZ);
  let cpIndex = out.filter((p) => p.kind === 'checkpoint').length;
  const totalRiseRemaining = Math.max(40, targetSummit - currY);
  const cpInterval = totalRiseRemaining / (extraCheckpoints + 1);
  let nextCpY = currY + cpInterval;
  let stepIdx = 0;

  // Deterministic pseudo-random helper
  const seedBase = prefix.charCodeAt(0) * 97 + prefix.length * 31;
  const det = (n: number) => {
    const x = Math.sin(seedBase + n * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };

  while (currY < targetSummit - 4.2) {
    stepIdx += 1;
    const isCp = currY >= nextCpY && cpIndex < 3 + extraCheckpoints;
    const mat = mats[stepIdx % mats.length];
    const radius = 13.5 + Math.sin(stepIdx * 0.25) * 4.5;
    const angStep = 0.42 + det(stepIdx) * 0.14;
    angle += angStep;

    const targetX = Math.round(Math.cos(angle) * radius * 100) / 100;
    const targetZ = Math.round(Math.sin(angle) * radius * 100) / 100;
    const dx = targetX - currX;
    const dz = targetZ - currZ;
    const dist = Math.hypot(dx, dz) || 1;

    // Step distance based cleanly on wide deck footprint + comfortable 1.9m jump gap (NO overlaps!)
    const maxCenterStep = 10.6;
    const stepX = dist > maxCenterStep ? Math.round((currX + (dx / dist) * maxCenterStep) * 100) / 100 : targetX;
    const stepZ = dist > maxCenterStep ? Math.round((currZ + (dz / dist) * maxCenterStep) * 100) / 100 : targetZ;
    const dirX = (stepX - currX) / (Math.hypot(stepX - currX, stepZ - currZ) || 1);
    const dirZ = (stepZ - currZ) / (Math.hypot(stepX - currX, stepZ - currZ) || 1);

    const prevPlat = out[out.length - 1];
    const fromBounce = prevPlat.kind === 'bounce';
    const fromAssist = false;

    if (isCp) {
      cpIndex += 1;
      nextCpY += cpInterval;
      currY = Math.round(Math.min(targetSummit - 4, currY + (fromBounce ? 3.8 : 1.55)) * 100) / 100;
      const cpLabel = checkpointNames[(cpIndex - 4) % checkpointNames.length] ?? `Sky Tier ${cpIndex}`;
      out.push({
        id: `${prefix}_cp_${cpIndex}`,
        kind: 'checkpoint',
        material: mat,
        x: stepX,
        y: currY,
        z: stepZ,
        w: 11.4,
        h: 3.6,
        d: 11.4,
        checkpointIndex: cpIndex,
        checkpointLabel: cpLabel,
        decor: 'flag',
        viaBounce: fromBounce,
        viaAssist: fromAssist && !fromBounce,
      });
      currX = stepX;
      currZ = stepZ;
      continue;
    }

    const pattern = stepIdx % 14;
    const rise = fromBounce ? 3.9 : 1.55;
    currY = Math.round(Math.min(targetSummit - 2.6, currY + rise) * 100) / 100;

    if (pattern === 2) {
      // Solid spacious stone terrace (replaces forward-launching boost pad!)
      out.push({
        id: `${prefix}_terrace_${stepIdx}`,
        kind: 'stone',
        material: 'copper',
        x: stepX,
        y: currY,
        z: stepZ,
        w: 7.4,
        h: 1.2,
        d: 7.4,
        viaBounce: fromBounce,
      });
    } else if (pattern === 5) {
      // Walkable Solid Horizontal Ring Platform (replaces wind updraft + floating hoop!)
      out.push({
        id: `${prefix}_ring_plat_${stepIdx}`,
        kind: 'marble',
        material: 'marble',
        x: stepX,
        y: currY,
        z: stepZ,
        w: 7.8,
        h: 1.2,
        d: 7.8,
        decor: 'ring',
        viaBounce: fromBounce,
      });
      currX = stepX;
      currZ = stepZ;
      continue;
    } else if (pattern === 7) {
      // Bounce pad
      out.push({
        id: `${prefix}_bounce_${stepIdx}`,
        kind: 'bounce',
        material: 'bounce',
        x: stepX,
        y: currY,
        z: stepZ,
        w: 5.4,
        h: 0.65,
        d: 5.4,
        bounceVelocity: 19.6,
        viaBounce: fromBounce,
      });
    } else if (pattern === 9) {
      // Rhythm Blink / Phase platform
      out.push({
        id: `${prefix}_blink_${stepIdx}`,
        kind: 'blink',
        material: 'marble',
        x: stepX,
        y: currY,
        z: stepZ,
        w: 6.8,
        h: 0.85,
        d: 6.8,
        blink: { period: 4.0, onRatio: 0.68, phase: (stepIdx * 0.9) % 4.0 },
        viaBounce: fromBounce,
      });
    } else if (pattern === 11) {
      // Wide deck with Spinning Sweeper Obstacle Bar!
      out.push({
        id: `${prefix}_sweep_${stepIdx}`,
        kind: 'stone',
        material: mat,
        x: stepX,
        y: currY,
        z: stepZ,
        w: 9.2,
        h: 1.6,
        d: 9.2,
        sweeper: { speed: stepIdx % 2 === 0 ? 1.25 : -1.25, length: 8.2, height: 0.72, phase: stepIdx * 0.6 },
        viaBounce: fromBounce,
      });
    } else if (pattern === 13) {
      // Spinning cross-arm turbine platform
      out.push({
        id: `${prefix}_rot_${stepIdx}`,
        kind: 'rotating',
        material: 'steel',
        x: stepX,
        y: currY,
        z: stepZ,
        w: 11.4,
        h: 0.75,
        d: 11.4,
        rotating: {
          speed: stepIdx % 2 === 0 ? 0.42 : -0.42,
          phase: stepIdx * 0.4,
          length: 12.2,
          width: 3.4,
          height: 0.65,
          arms: stepIdx % 4 === 1 ? 2 : 4,
        },
        viaBounce: fromBounce,
      });
    } else if (pattern === 4 || pattern === 10) {
      // Moving lift/slider platform
      const axis = pattern === 4 ? 'x' : 'z';
      out.push({
        id: `${prefix}_move_${stepIdx}`,
        kind: 'moving',
        material: 'steel',
        x: stepX,
        y: currY,
        z: stepZ,
        w: 6.8,
        h: 0.85,
        d: 6.8,
        moving: { axis, amplitude: 1.9, speed: 1.1, phase: stepIdx * 0.7 },
        viaBounce: fromBounce,
      });
    } else if (pattern === 6) {
      // Crumbling slab
      out.push({
        id: `${prefix}_crumble_${stepIdx}`,
        kind: 'crumble',
        material: 'terracotta',
        x: stepX,
        y: currY,
        z: stepZ,
        w: 6.4,
        h: 0.9,
        d: 6.4,
        viaBounce: fromBounce,
      });
    } else if (pattern === 3 || pattern === 8) {
      // Wide sleek bridge plank oriented cleanly along travel axis
      const alongX = Math.abs(dirX) >= Math.abs(dirZ);
      out.push({
        id: `${prefix}_beam_${stepIdx}`,
        kind: 'beam',
        material: 'timber',
        x: stepX,
        y: currY,
        z: stepZ,
        w: alongX ? 8.8 : 4.2,
        h: 0.72,
        d: alongX ? 4.2 : 8.8,
        viaBounce: fromBounce,
      });
    } else {
      // Spacious landing terrace with occasional decor
      out.push({
        id: `${prefix}_deck_${stepIdx}`,
        kind: stepIdx % 2 === 0 ? 'stone' : 'marble',
        material: mat,
        x: stepX,
        y: currY,
        z: stepZ,
        w: 8.2,
        h: 1.8,
        d: 8.0,
        decor: stepIdx % 6 === 0 ? 'ring' : stepIdx % 6 === 1 ? 'lamp' : undefined,
        viaBounce: fromBounce,
      });
    }

    currX = stepX;
    currZ = stepZ;
  }

  // Final grand spacious summit deck (guarantee smooth <= 1.5m rises to summit)
  const sumAngle = angle + 0.35;
  const sumX = Math.round(Math.cos(sumAngle) * 10.5 * 100) / 100;
  const sumZ = Math.round(Math.sin(sumAngle) * 10.5 * 100) / 100;
  while (out[out.length - 1].y < targetSummit - 2.9) {
    const prev = out[out.length - 1];
    angle += 0.32;
    const bridgeX = Math.round((prev.x + (sumX - prev.x) * 0.45) * 100) / 100;
    const bridgeZ = Math.round((prev.z + (sumZ - prev.z) * 0.45) * 100) / 100;
    const nextY = Math.round(Math.min(targetSummit - 1.5, prev.y + 1.45) * 100) / 100;
    out.push({
      id: `${prefix}_step_${stepIdx++}`,
      kind: 'marble',
      material: 'marble',
      x: bridgeX,
      y: nextY,
      z: bridgeZ,
      w: 8.6,
      h: 1.5,
      d: 8.6,
    });
  }
  const prevFinal = out[out.length - 1];
  const approachY = Math.round(Math.min(targetSummit - 1.4, prevFinal.y + 1.45) * 100) / 100;
  out.push({
    id: `${prefix}_approach`,
    kind: 'marble',
    material: 'marble',
    x: Math.round(((prevFinal.x + sumX) * 0.5) * 100) / 100,
    y: approachY,
    z: Math.round(((prevFinal.z + sumZ) * 0.5) * 100) / 100,
    w: 9.0,
    h: 1.6,
    d: 9.0,
  });
  out.push({
    id: 'summit_sanctuary',
    kind: 'summit',
    material: 'marble',
    x: sumX,
    y: targetSummit,
    z: sumZ,
    w: 17.5,
    h: 4.4,
    d: 17.5,
    decor: 'astrolabe',
  });

  return out;
}

// Scale zone boundaries smoothly to match the new 10x larger vertical megatower heights
function scaleZones(baseZones: ZoneDef[], oldTop: number, newTop: number): ZoneDef[] {
  const s = newTop / oldTop;
  return baseZones.map((z, idx) => ({
    ...z,
    minY: idx === 0 ? -50 : Math.round(z.minY * s),
    maxY: idx === baseZones.length - 1 ? newTop + 100 : Math.round(z.maxY * s),
  }));
}

/**
 * EMBER SPIRE (420m) — COMPLETELY DISTINCT INDUSTRIAL ZIG-ZAG CALDERA FORTRESS
 * Geometry: Wide East <-> West switchback bridge lanes climbing straight up a molten canyon (NO spiral!).
 * Exclusive mechanics: Conveyor Belts, Erupting Steam/Lava Geysers, Swinging Iron Forge Pendulums!
 */
function buildEmberFortress(targetSummit: number): PlatformDef[] {
  const out: PlatformDef[] = [];
  const cpNames = [
    'Smelter Gate',
    'Obsidian Rim',
    'Slag Conveyor',
    'Hammer Foundry',
    'Magma Vent',
    'Ash Gantry',
    'Cinder Bastion',
    'Furnace Zenith',
  ];

  // Opening: wide basalt forge plaza with industrial smokestack gate straight ahead!
  out.push({
    id: 'start_island',
    kind: 'island',
    material: 'obsidian',
    x: 0,
    y: 0,
    z: 0,
    w: 19.0,
    h: 5.5,
    d: 19.0,
    decor: 'arch',
  });
  // Immediate visual hook straight ahead: clean forged industrial deck (NO pushing conveyor!)
  out.push({
    id: 'em_intro_deck',
    kind: 'stone',
    material: 'steel',
    colorTint: 0x6b4a3e,
    x: 0,
    y: 1.2,
    z: -16.8,
    w: 7.8,
    h: 1.1,
    d: 9.8,
    decor: 'ring',
  });
  // Wide iron bridge guarded by a swinging forge pendulum hammer!
  out.push({
    id: 'em_intro_pend',
    kind: 'stone',
    material: 'obsidian',
    x: 0,
    y: 2.6,
    z: -28.4,
    w: 10.6,
    h: 1.6,
    d: 8.8,
    pendulum: { speed: 1.65, maxAngle: 0.72, length: 5.4, radius: 1.15, axis: 'x', phase: 0.3, height: 7.2 },
  });
  // Solid basalt stepping ring platform beside the approach (NO flying geyser!)
  out.push({
    id: 'em_intro_ring',
    kind: 'stone',
    material: 'copper',
    x: 11.4,
    y: 3.6,
    z: -28.4,
    w: 7.2,
    h: 1.2,
    d: 7.2,
    decor: 'ring',
  });

  // Switchback canyon climbing loop (East -> Step North -> West -> Step North)
  let currX = 11.4;
  let currY = 3.6;
  let currZ = -28.4;
  let dir = 1; // +1 = heading East (+X), -1 = heading West (-X)
  let laneCount = 0;
  let stepIdx = 0;
  let cpIndex = 0;
  const totalRise = targetSummit - currY;
  const cpInterval = totalRise / (cpNames.length + 1);
  let nextCpY = currY + cpInterval;

  while (currY < targetSummit - 4.0) {
    stepIdx += 1;
    const isCp = currY >= nextCpY && cpIndex < cpNames.length;
    const laneStep = stepIdx % 6;

    // Wide non-overlapping canyon switchback step!
    let nextX = currX;
    let nextZ = currZ;
    let moveDirX = dir;

    if (laneStep === 0) {
      dir = dir === 1 ? -1 : 1;
      laneCount += 1;
      nextZ = currZ + (laneCount % 2 === 1 ? -11.4 : 11.4);
      moveDirX = 0;
    } else {
      nextX = Math.max(-34, Math.min(34, currX + dir * 11.4));
      if (nextX === currX) {
        dir = -dir;
        nextX = currX + dir * 11.4;
        moveDirX = dir;
      }
    }

    const prevPlat = out[out.length - 1];
    const fromBounce = prevPlat.kind === 'bounce';
    const fromAssist = false;
    const rise = fromBounce ? 3.8 : 1.5;
    currY = Math.round(Math.min(targetSummit - 2.6, currY + rise) * 100) / 100;

    if (isCp) {
      cpIndex += 1;
      nextCpY += cpInterval;
      out.push({
        id: `em_cp_${cpIndex}`,
        kind: 'checkpoint',
        material: cpIndex % 2 === 0 ? 'copper' : 'obsidian',
        x: Math.round(nextX * 100) / 100,
        y: currY,
        z: Math.round(nextZ * 100) / 100,
        w: 11.8,
        h: 3.4,
        d: 10.6,
        checkpointIndex: cpIndex,
        checkpointLabel: cpNames[(cpIndex - 1) % cpNames.length],
        decor: 'flag',
        viaBounce: fromBounce,
        viaAssist: fromAssist && !fromBounce,
      });
      currX = nextX;
      currZ = nextZ;
      continue;
    }

    const pat = stepIdx % 11;
    if (pat === 1 || pat === 5) {
      // Forged Industrial Steel Walkway Deck (NO forward-pushing conveyor!)
      const isAlongX = Math.abs(moveDirX) > 0.5;
      out.push({
        id: `em_steel_${stepIdx}`,
        kind: 'stone',
        material: 'steel',
        colorTint: pat === 1 ? 0x5c433a : 0x4b5563,
        x: Math.round(nextX * 100) / 100,
        y: currY,
        z: Math.round(nextZ * 100) / 100,
        w: isAlongX ? 8.8 : 6.8,
        h: 1.15,
        d: isAlongX ? 6.8 : 8.8,
        decor: pat === 5 ? 'ring' : undefined,
        viaBounce: fromBounce,
      });
    } else if (pat === 3 || pat === 8) {
      // Wide Volcanic Bridge guarded by Swinging Iron Forge Pendulum Hammer!
      out.push({
        id: `em_pend_${stepIdx}`,
        kind: 'stone',
        material: pat === 3 ? 'obsidian' : 'copper',
        x: Math.round(nextX * 100) / 100,
        y: currY,
        z: Math.round(nextZ * 100) / 100,
        w: 9.2,
        h: 1.5,
        d: 8.6,
        pendulum: {
          speed: pat === 3 ? 1.75 : 2.05,
          maxAngle: 0.74,
          length: 5.5,
          radius: 1.15,
          axis: Math.abs(moveDirX) > 0.5 ? 'z' : 'x',
          phase: stepIdx * 0.85,
          height: 7.4,
        },
        viaBounce: fromBounce,
      });
    } else if (pat === 4) {
      // Solid Basalt Ring Platform (NO erupting flying geyser!)
      out.push({
        id: `em_ring_pad_${stepIdx}`,
        kind: 'stone',
        material: 'obsidian',
        x: Math.round(nextX * 100) / 100,
        y: currY,
        z: Math.round(nextZ * 100) / 100,
        w: 7.8,
        h: 1.4,
        d: 7.8,
        decor: 'ring',
        viaBounce: fromBounce,
      });
    } else if (pat === 7) {
      // Heavy Industrial Shipping Container Gantry
      out.push({
        id: `em_cont_${stepIdx}`,
        kind: 'container',
        material: 'steel',
        x: Math.round(nextX * 100) / 100,
        y: currY,
        z: Math.round(nextZ * 100) / 100,
        w: 9.2,
        h: 2.8,
        d: 6.2,
        colorTint: stepIdx % 2 === 0 ? 0xa33a27 : 0x6b3a2e,
        viaBounce: fromBounce,
        viaAssist: fromAssist && !fromBounce,
      });
    } else if (pat === 9) {
      // Volcanic Bounce Pad
      out.push({
        id: `em_bounce_${stepIdx}`,
        kind: 'bounce',
        material: 'bounce',
        x: Math.round(nextX * 100) / 100,
        y: currY,
        z: Math.round(nextZ * 100) / 100,
        w: 5.6,
        h: 0.65,
        d: 5.6,
        bounceVelocity: 19.6,
        viaBounce: fromBounce,
        viaAssist: fromAssist && !fromBounce,
      });
    } else if (pat === 10) {
      // Crumbling Basalt Slab
      out.push({
        id: `em_crumble_${stepIdx}`,
        kind: 'crumble',
        material: 'terracotta',
        x: Math.round(nextX * 100) / 100,
        y: currY,
        z: Math.round(nextZ * 100) / 100,
        w: 6.8,
        h: 0.9,
        d: 6.8,
        viaBounce: fromBounce,
        viaAssist: fromAssist && !fromBounce,
      });
    } else {
      // Rotating Forge Smelter Turbine
      out.push({
        id: `em_rot_${stepIdx}`,
        kind: 'rotating',
        material: 'copper',
        x: Math.round(nextX * 100) / 100,
        y: currY,
        z: Math.round(nextZ * 100) / 100,
        w: 11.4,
        h: 0.75,
        d: 11.4,
        rotating: {
          speed: stepIdx % 2 === 0 ? 0.5 : -0.5,
          phase: stepIdx * 0.4,
          length: 12.2,
          width: 3.4,
          height: 0.65,
          arms: stepIdx % 4 === 0 ? 4 : 2,
        },
        viaBounce: fromBounce,
        viaAssist: fromAssist && !fromBounce,
      });
    }

    currX = nextX;
    currZ = nextZ;
  }

  // Smooth final climb to Caldera Furnace Summit
  const sumX = 0;
  const sumZ = -20;
  while (out[out.length - 1].y < targetSummit - 2.9) {
    const prev = out[out.length - 1];
    const nextY = Math.round(Math.min(targetSummit - 1.5, prev.y + 1.45) * 100) / 100;
    out.push({
      id: `em_step_${stepIdx++}`,
      kind: 'stone',
      material: 'obsidian',
      x: Math.round((prev.x + (sumX - prev.x) * 0.45) * 100) / 100,
      y: nextY,
      z: Math.round((prev.z + (sumZ - prev.z) * 0.45) * 100) / 100,
      w: 8.8,
      h: 1.5,
      d: 8.8,
    });
  }
  const prevFinal = out[out.length - 1];
  out.push({
    id: 'em_approach',
    kind: 'stone',
    material: 'copper',
    x: Math.round(((prevFinal.x + sumX) * 0.5) * 100) / 100,
    y: Math.round(Math.min(targetSummit - 1.4, prevFinal.y + 1.45) * 100) / 100,
    z: Math.round(((prevFinal.z + sumZ) * 0.5) * 100) / 100,
    w: 9.0,
    h: 1.4,
    d: 9.0,
  });
  out.push({
    id: 'summit_sanctuary',
    kind: 'summit',
    material: 'obsidian',
    x: sumX,
    y: targetSummit,
    z: sumZ,
    w: 17.5,
    h: 4.4,
    d: 17.5,
    decor: 'astrolabe',
  });

  return out;
}

/**
 * FROST SANCTUM (460m) — COMPLETELY DISTINCT SQUARE/DIAMOND POLAR GLACIER SANCTUARY
 * Geometry: Monumental sharp 90-degree square wing staircases & wide frozen skating plazas (NO spiral, NO canyon zig-zag!).
 * Exclusive mechanics: Slippery Low-Friction Ice Skating Decks, Dynamic Tilting Seesaw Bridges, Horizontal Blizzard Crosswind Gust Tunnels!
 */
function buildFrostSanctum(targetSummit: number): PlatformDef[] {
  const out: PlatformDef[] = [];
  const cpNames = [
    'Rime Gate',
    'Skating Plaza',
    'Aurora Wing',
    'Seesaw Spire',
    'Blizzard Bridge',
    'Glacier Crown',
    'Frost Citadel',
    'Polar Zenith',
  ];

  // Opening: wide rich slate-blue & indigo glacier terrace (NOT glaring white!) under Aurora Crescent Arch!
  out.push({
    id: 'start_island',
    kind: 'island',
    material: 'travertine',
    colorTint: 0x568cb8,
    x: 0,
    y: 0,
    z: 0,
    w: 19.0,
    h: 5.5,
    d: 19.0,
    decor: 'arch',
  });
  // Immediate visual hook straight ahead: deep teal-blue Ice Skating Runway!
  out.push({
    id: 'fr_intro_ice',
    kind: 'ice',
    material: 'steel',
    colorTint: 0x1e6091,
    x: 0,
    y: 1.2,
    z: -16.8,
    w: 8.6,
    h: 1.15,
    d: 10.6,
  });
  // Followed directly by a Dynamic Tilting Seesaw Ice Balance Bridge!
  out.push({
    id: 'fr_intro_seesaw',
    kind: 'seesaw',
    material: 'steel',
    colorTint: 0x2c4a6b,
    x: 0,
    y: 2.6,
    z: -28.0,
    w: 11.4,
    h: 0.72,
    d: 5.2,
    seesaw: { axis: 'x', maxTilt: 0.24 },
  });
  // Solid Glacier Ring Platform on the east wing (NO blowing gust!)
  out.push({
    id: 'fr_intro_ring',
    kind: 'marble',
    material: 'travertine',
    colorTint: 0x4f84ad,
    x: 11.2,
    y: 3.8,
    z: -28.0,
    w: 7.4,
    h: 1.25,
    d: 7.4,
    decor: 'ring',
  });

  // Crisp 90-degree square wing perimeter climbing (N -> E -> S -> W around central void!)
  const corners = [
    { dx: 1, dz: 0 }, // East
    { dx: 0, dz: 1 }, // South
    { dx: -1, dz: 0 }, // West
    { dx: 0, dz: -1 }, // North
  ];
  let currX = 11.2;
  let currY = 3.8;
  let currZ = -28.0;
  let sideIdx = 0;
  let stepsOnSide = 0;
  let stepIdx = 0;
  let cpIndex = 0;
  const sideLen = 6;
  const totalRise = targetSummit - currY;
  const cpInterval = totalRise / (cpNames.length + 1);
  let nextCpY = currY + cpInterval;

  while (currY < targetSummit - 4.0) {
    stepIdx += 1;
    stepsOnSide += 1;
    if (stepsOnSide > sideLen) {
      stepsOnSide = 1;
      sideIdx = (sideIdx + 1) % 4;
    }
    const dirVec = corners[sideIdx];
    const nextX = Math.max(-36, Math.min(36, Math.round((currX + dirVec.dx * 11.4) * 100) / 100));
    const nextZ = Math.max(-38, Math.min(28, Math.round((currZ + dirVec.dz * 11.4) * 100) / 100));
    const isCp = currY >= nextCpY && cpIndex < cpNames.length;
    const prevPlat = out[out.length - 1];
    const fromBounce = prevPlat.kind === 'bounce';
    const rise = fromBounce ? 3.8 : 1.5;
    currY = Math.round(Math.min(targetSummit - 2.6, currY + rise) * 100) / 100;

    if (isCp) {
      cpIndex += 1;
      nextCpY += cpInterval;
      out.push({
        id: `fr_cp_${cpIndex}`,
        kind: 'checkpoint',
        material: cpIndex % 2 === 0 ? 'obsidian' : 'travertine',
        colorTint: cpIndex % 2 === 0 ? undefined : 0x5388b3,
        x: nextX,
        y: currY,
        z: nextZ,
        w: 11.6,
        h: 3.4,
        d: 11.6,
        checkpointIndex: cpIndex,
        checkpointLabel: cpNames[(cpIndex - 1) % cpNames.length],
        decor: 'flag',
        viaBounce: fromBounce,
      });
      currX = nextX;
      currZ = nextZ;
      continue;
    }

    const pat = stepIdx % 10;
    const alongX = Math.abs(dirVec.dx) > 0.5;
    if (pat === 1 || pat === 4 || pat === 7) {
      // Wide Slippery Glacial Teal-Blue Ice Skating Plaza!
      out.push({
        id: `fr_ice_${stepIdx}`,
        kind: 'ice',
        material: 'steel',
        colorTint: 0x1e6091,
        x: nextX,
        y: currY,
        z: nextZ,
        w: alongX ? 9.0 : 7.8,
        h: 1.15,
        d: alongX ? 7.8 : 9.0,
        viaBounce: fromBounce,
      });
    } else if (pat === 2 || pat === 6) {
      // Dynamic Tilting Polar Seesaw Balance Bridge!
      out.push({
        id: `fr_seesaw_${stepIdx}`,
        kind: 'seesaw',
        material: 'steel',
        colorTint: 0x2c4a6b,
        x: nextX,
        y: currY,
        z: nextZ,
        w: alongX ? 10.6 : 5.4,
        h: 0.72,
        d: alongX ? 5.4 : 10.6,
        seesaw: { axis: alongX ? 'x' : 'z', maxTilt: 0.25 },
        viaBounce: fromBounce,
      });
    } else if (pat === 3) {
      // Walkable Solid Glacier Ring Platform (NO crosswind gust!)
      out.push({
        id: `fr_ring_deck_${stepIdx}`,
        kind: 'marble',
        material: 'travertine',
        colorTint: 0x4c82ab,
        x: nextX,
        y: currY,
        z: nextZ,
        w: 8.4,
        h: 1.5,
        d: 8.4,
        decor: 'ring',
        viaBounce: fromBounce,
      });
    } else if (pat === 5) {
      // Blinking dark-slate phase deck
      out.push({
        id: `fr_blink_${stepIdx}`,
        kind: 'blink',
        material: 'travertine',
        colorTint: 0x587cc4,
        x: nextX,
        y: currY,
        z: nextZ,
        w: 7.4,
        h: 0.85,
        d: 7.4,
        blink: { period: 4.2, onRatio: 0.68, phase: (stepIdx * 0.8) % 4.2 },
        viaBounce: fromBounce,
      });
    } else if (pat === 8) {
      // Glacial Bounce Pad
      out.push({
        id: `fr_bounce_${stepIdx}`,
        kind: 'bounce',
        material: 'bounce',
        x: nextX,
        y: currY,
        z: nextZ,
        w: 5.6,
        h: 0.65,
        d: 5.6,
        bounceVelocity: 19.8,
        viaBounce: fromBounce,
      });
    } else if (pat === 9) {
      // Moving Glacier Lift (slate-indigo stone so edges read sharply!)
      out.push({
        id: `fr_move_${stepIdx}`,
        kind: 'moving',
        material: 'travertine',
        colorTint: 0x5a8fb8,
        x: nextX,
        y: currY,
        z: nextZ,
        w: 7.2,
        h: 0.85,
        d: 7.2,
        moving: { axis: alongX ? 'z' : 'x', amplitude: 1.85, speed: 1.15, phase: stepIdx * 0.6 },
        viaBounce: fromBounce,
      });
    } else {
      // Grand Obsidian & Twilight Slate Polar Terrace
      out.push({
        id: `fr_terrace_${stepIdx}`,
        kind: 'marble',
        material: stepIdx % 2 === 0 ? 'obsidian' : 'travertine',
        colorTint: stepIdx % 2 === 0 ? undefined : 0x5286b0,
        x: nextX,
        y: currY,
        z: nextZ,
        w: 8.6,
        h: 1.8,
        d: 8.6,
        decor: 'lamp',
        viaBounce: fromBounce,
      });
    }

    currX = nextX;
    currZ = nextZ;
  }

  // Smooth final climb to Polar Sanctuary Summit
  const sumX = 0;
  const sumZ = -4;
  while (out[out.length - 1].y < targetSummit - 2.9) {
    const prev = out[out.length - 1];
    const nextY = Math.round(Math.min(targetSummit - 1.5, prev.y + 1.45) * 100) / 100;
    out.push({
      id: `fr_step_${stepIdx++}`,
      kind: 'ice',
      material: 'steel',
      colorTint: 0x1e6091,
      x: Math.round((prev.x + (sumX - prev.x) * 0.45) * 100) / 100,
      y: nextY,
      z: Math.round((prev.z + (sumZ - prev.z) * 0.45) * 100) / 100,
      w: 8.6,
      h: 1.4,
      d: 8.6,
    });
  }
  const prevFinal = out[out.length - 1];
  out.push({
    id: 'fr_approach',
    kind: 'ice',
    material: 'steel',
    colorTint: 0x1e6091,
    x: Math.round(((prevFinal.x + sumX) * 0.5) * 100) / 100,
    y: Math.round(Math.min(targetSummit - 1.4, prevFinal.y + 1.45) * 100) / 100,
    z: Math.round(((prevFinal.z + sumZ) * 0.5) * 100) / 100,
    w: 9.0,
    h: 1.4,
    d: 9.0,
  });
  out.push({
    id: 'summit_sanctuary',
    kind: 'summit',
    material: 'travertine',
    colorTint: 0x4f84ad,
    x: sumX,
    y: targetSummit,
    z: sumZ,
    w: 17.5,
    h: 4.4,
    d: 17.5,
    decor: 'astrolabe',
  });

  return out;
}

/**
 * Mathematical non-overlap spacing pass:
 * Separates consecutive wide platforms so NO two platforms ever clip inside each other,
 * while preserving comfortable jump gaps (1.3m - 2.6m) from edge to edge all the way to the summit.
 */
function separateOverlappingPlatforms(platforms: PlatformDef[]): PlatformDef[] {
  const halfFootprint = (p: PlatformDef): { hx: number; hz: number } => {
    if (p.rotating) {
      const r = p.rotating.length * 0.52;
      return { hx: r, hz: r };
    }
    const c = Math.abs(Math.cos(p.rotY ?? 0));
    const s = Math.abs(Math.sin(p.rotY ?? 0));
    return {
      hx: (p.w * c + p.d * s) * 0.5,
      hz: (p.w * s + p.d * c) * 0.5,
    };
  };

  const overlapsAnyEarlier = (idx: number, x: number, y: number, z: number, hc: { hx: number; hz: number }, pad: number): boolean => {
    for (let j = Math.max(0, idx - 18); j < idx - 1; j++) {
      const o = platforms[j];
      if (Math.abs(y - o.y) > 2.55) continue;
      const ho = halfFootprint(o);
      const ox = (ho.hx + hc.hx + pad) - Math.abs(x - o.x);
      const oz = (ho.hz + hc.hz + pad) - Math.abs(z - o.z);
      if (ox > 0 && oz > 0) return true;
    }
    return false;
  };

  const angleOffsets = [
    0, 0.25, -0.25, 0.5, -0.5, 0.78, -0.78, 1.05, -1.05, 1.35, -1.35, 1.65, -1.65, 2.0, -2.0, 2.4, -2.4, Math.PI,
  ];

  for (let i = 1; i < platforms.length; i++) {
    const prev = platforms[i - 1];
    const curr = platforms[i];
    const hp = halfFootprint(prev);
    const hc = halfFootprint(curr);

    const rawDx = curr.x - prev.x;
    const rawDz = curr.z - prev.z;
    const rawLen = Math.hypot(rawDx, rawDz);
    const baseAng = rawLen < 0.01 ? (i === 1 ? -Math.PI * 0.5 : i * 0.65) : Math.atan2(rawDz, rawDx);
    const hasRot = !!(prev.rotY || curr.rotY);
    const hasTurbine = !!(prev.rotating || curr.rotating);
    const desiredGap = curr.kind === 'summit' ? 1.55 : hasRot ? 0.65 : hasTurbine ? 0.8 : 1.35;
    const maxGap = hasRot ? 1.05 : hasTurbine ? 1.25 : curr.viaBounce ? 2.25 : 1.95;

    let placed = false;
    for (const off of angleOffsets) {
      const ang = baseAng + off;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const sumHx = hp.hx + hc.hx;
      const sumHz = hp.hz + hc.hz;
      const tx = Math.abs(dx) > 0.001 ? sumHx / Math.abs(dx) : Infinity;
      const tz = Math.abs(dz) > 0.001 ? sumHz / Math.abs(dz) : Infinity;
      const minTouchDist = Math.min(tx, tz);
      const dist = off === 0
        ? Math.min(minTouchDist + maxGap, Math.max(minTouchDist + desiredGap, rawLen))
        : minTouchDist + desiredGap;
      const candX = Math.round((prev.x + dx * dist) * 100) / 100;
      const candZ = Math.round((prev.z + dz * dist) * 100) / 100;
      if (!overlapsAnyEarlier(i, candX, curr.y, candZ, hc, 0.25)) {
        curr.x = candX;
        curr.z = candZ;
        placed = true;
        break;
      }
    }

    if (!placed) {
      // Fallback: place directly at baseAng at clean non-overlapping distance from prev
      const dx = Math.cos(baseAng);
      const dz = Math.sin(baseAng);
      const sumHx = hp.hx + hc.hx;
      const sumHz = hp.hz + hc.hz;
      const tx = Math.abs(dx) > 0.001 ? sumHx / Math.abs(dx) : Infinity;
      const tz = Math.abs(dz) > 0.001 ? sumHz / Math.abs(dz) : Infinity;
      const dist = Math.min(tx, tz) + desiredGap;
      curr.x = Math.round((prev.x + dx * dist) * 100) / 100;
      curr.z = Math.round((prev.z + dz * dist) * 100) / 100;
    }
  }

  return platforms;
}

const CITADEL_PLATFORMS = separateOverlappingPlatforms(
  buildMegatower(
    buildCitadelCourse(),
    100,
    600,
    'ct',
    ['travertine', 'marble', 'terracotta', 'copper'],
    6,
    ['Sunlit Aqueduct', 'Windmill Bastion', 'Cloud Sanctum', 'Golden Terrace', 'Aether Spire', 'Crown Citadel'],
  ),
);

const VOLCANIC_PLATFORMS = separateOverlappingPlatforms(buildEmberFortress(520));

const AURORA_PLATFORMS = separateOverlappingPlatforms(buildFrostSanctum(560));

export const LOCATIONS: LocationDef[] = [
  {
    id: 'sunlit_citadel',
    name: 'Sunlit Citadel',
    tagline: '600m Spiral Ruins · Ring Decks, Sweepers & Moving Lifts',
    summitAltitude: 600,
    shaderMode: 'clouds',
    defaultRoom: 'CITADEL',
    accentHex: '#e8bf68',
    seaTopColor: 0xf4f0e8,
    seaDeepColor: 0x99bddb,
    seaEmissiveColor: 0xd9e8f5,
    wispColor: 0xffffff,
    zones: scaleZones(ZONES, 100, 600),
    platforms: CITADEL_PLATFORMS,
  },
  {
    id: 'volcanic_forge',
    name: 'Ember Spire',
    tagline: '520m Forge Canyon · Pendulums, Containers & Ring Decks',
    summitAltitude: 520,
    shaderMode: 'ember',
    defaultRoom: 'EMBER',
    accentHex: '#f0834a',
    seaTopColor: 0xff8a3d,
    seaDeepColor: 0x45140c,
    seaEmissiveColor: 0xd94e1f,
    wispColor: 0xffb36b,
    zones: scaleZones(VOLCANIC_ZONES, 85, 520),
    platforms: VOLCANIC_PLATFORMS,
  },
  {
    id: 'aurora_glacier',
    name: 'Frost Sanctum',
    tagline: '560m Twilight Glacier · Ice Decks, Seesaws & Ring Decks',
    summitAltitude: 560,
    shaderMode: 'aurora',
    defaultRoom: 'FROST',
    accentHex: '#5eead4',
    seaTopColor: 0x38a3a5,
    seaDeepColor: 0x0f2740,
    seaEmissiveColor: 0x1c658c,
    wispColor: 0x9ae6e2,
    zones: scaleZones(AURORA_ZONES, 92, 560),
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
