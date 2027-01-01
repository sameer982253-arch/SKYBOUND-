import type { GameSettings, OutfitId } from './types';

export interface OutfitDef {
  id: OutfitId;
  name: string;
  tagline: string;
  swatch: string;
  jacket: number;
  pants: number;
  boots: number;
  armor: number;
  skin: number;
  hair: number;
  scarf: number;
  glow: number;
  headgear: 'hair' | 'hood' | 'ronin_hat' | 'crown' | 'visor';
  backpiece: 'pack' | 'wings' | 'cape' | 'quiver';
  armorMetal: number;
  armorRough: number;
}

export const OUTFITS: OutfitDef[] = [
  {
    id: 'sky_nomad',
    name: 'Sky Nomad',
    tagline: 'Sunlit windrunner coat & compass pack',
    swatch: '#3a6ea5',
    jacket: 0x26446b,
    pants: 0x2b3340,
    boots: 0x5c3c28,
    armor: 0xd9b15f,
    skin: 0xe6b898,
    hair: 0x2f241c,
    scarf: 0xd44b36,
    glow: 0x73e2f5,
    headgear: 'hair',
    backpiece: 'pack',
    armorMetal: 0.72,
    armorRough: 0.28,
  },
  {
    id: 'crimson_ronin',
    name: 'Crimson Ronin',
    tagline: 'Lacquer samurai armor & bamboo hat',
    swatch: '#c83e37',
    jacket: 0x8f2222,
    pants: 0x1d1e26,
    boots: 0x2b1d17,
    armor: 0x262932,
    skin: 0xdfad8a,
    hair: 0x181518,
    scarf: 0xf4a261,
    glow: 0xff6b35,
    headgear: 'ronin_hat',
    backpiece: 'cape',
    armorMetal: 0.85,
    armorRough: 0.24,
  },
  {
    id: 'jade_ranger',
    name: 'Jade Ranger',
    tagline: 'Forest stalker cloak & archer quiver',
    swatch: '#2f8a6e',
    jacket: 0x235c4b,
    pants: 0x2a2f2a,
    boots: 0x4b3321,
    armor: 0x99b898,
    skin: 0xd9a27c,
    hair: 0x3b2a1e,
    scarf: 0x5eead4,
    glow: 0x6fffe9,
    headgear: 'hood',
    backpiece: 'quiver',
    armorMetal: 0.4,
    armorRough: 0.56,
  },
  {
    id: 'solar_paladin',
    name: 'Solar Paladin',
    tagline: 'Gilded temple plate & sky wings',
    swatch: '#e8b954',
    jacket: 0xf0eadb,
    pants: 0x3a3d45,
    boots: 0x9e7834,
    armor: 0xe8bf5c,
    skin: 0xebb999,
    hair: 0xc2954e,
    scarf: 0xffd166,
    glow: 0xffe084,
    headgear: 'crown',
    backpiece: 'wings',
    armorMetal: 0.94,
    armorRough: 0.18,
  },
  {
    id: 'frost_valkyrie',
    name: 'Frost Valkyrie',
    tagline: 'Glacial steel mail & aurora visor',
    swatch: '#5fc8e8',
    jacket: 0x2f5a78,
    pants: 0x1e2c3d,
    boots: 0x4c6882,
    armor: 0xd4f1fc,
    skin: 0xf0c9b1,
    hair: 0xd9e8f5,
    scarf: 0x4fd1c5,
    glow: 0x7df9ff,
    headgear: 'visor',
    backpiece: 'wings',
    armorMetal: 0.88,
    armorRough: 0.2,
  },
  {
    id: 'obsidian_phantom',
    name: 'Obsidian Phantom',
    tagline: 'Shadow-forged hood & ember core',
    swatch: '#4a4e69',
    jacket: 0x1f222e,
    pants: 0x151720,
    boots: 0x252834,
    armor: 0x5c6078,
    skin: 0xc99674,
    hair: 0x14151c,
    scarf: 0x9b5de5,
    glow: 0xc77dff,
    headgear: 'hood',
    backpiece: 'cape',
    armorMetal: 0.82,
    armorRough: 0.28,
  },
];

export function getOutfit(id: string | null | undefined): OutfitDef {
  return OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
}

export const OUTFIT_STORAGE_KEY = 'skybound_outfit_v1';
export const SETTINGS_STORAGE_KEY = 'skybound_settings_v1';
export const PLAYER_ID_STORAGE_KEY = 'skybound_player_id_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  sfxVolume: 1.0,
  windVolume: 0.55,
  lookSensitivity: 1.0,
  graphicsQuality: 'high',
  showTouchOnDesktop: false,
};

export function loadSavedOutfit(): OutfitId {
  try {
    const v = window.localStorage.getItem(OUTFIT_STORAGE_KEY);
    if (v && OUTFITS.some((o) => o.id === v)) return v as OutfitId;
  } catch {
    // ignore storage failures
  }
  return 'sky_nomad';
}

export function saveOutfit(id: OutfitId): void {
  try {
    window.localStorage.setItem(OUTFIT_STORAGE_KEY, id);
  } catch {
    // ignore storage failures
  }
}

export function loadSavedSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const p = JSON.parse(raw);
    return {
      sfxVolume: typeof p.sfxVolume === 'number' ? Math.max(0, Math.min(1, p.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      windVolume: typeof p.windVolume === 'number' ? Math.max(0, Math.min(1, p.windVolume)) : DEFAULT_SETTINGS.windVolume,
      lookSensitivity:
        typeof p.lookSensitivity === 'number'
          ? Math.max(0.5, Math.min(2.0, p.lookSensitivity))
          : DEFAULT_SETTINGS.lookSensitivity,
      graphicsQuality:
        p.graphicsQuality === 'low' || p.graphicsQuality === 'medium' || p.graphicsQuality === 'high'
          ? p.graphicsQuality
          : DEFAULT_SETTINGS.graphicsQuality,
      showTouchOnDesktop: Boolean(p.showTouchOnDesktop),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage failures
  }
}

export function getOrCreatePersistentPlayerId(): string {
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,40}$/.test(existing)) return existing;
    const generated = `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(PLAYER_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}
