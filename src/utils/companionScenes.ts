/**
 * @file src/utils/companionScenes.ts
 * Unified entry point for all 12 lightweight animated game & activity
 * environment renderers (`drawCompanionScene`) and catalog exports.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
export {
  applySceneThemeToProject,
  COMPANION_SCENES,
  COMPANION_SCENE_MAP,
  type CompanionSceneId,
  type CompanionSceneSpec,
  type SceneCategory,
  type SceneDrawOptions,
} from './companionSceneCatalog.ts';
import type { CompanionSceneId, SceneDrawOptions } from './companionSceneCatalog.ts';
import {
  drawDeepSpace,
  drawDesertCaravan,
  drawHighwayRush,
  drawMeadowClouds,
  drawOceanWaves,
  drawVolcanoEmbers,
} from './companionSceneRenderA.ts';
import {
  drawForestFireflies,
  drawLanternTwilight,
  drawRainyCity,
  drawScienceGrid,
  drawSnowfallPine,
  drawTabletopFelt,
} from './companionSceneRenderB.ts';

/** Renders one lightweight procedural frame of the specified animated environment. */
export function drawCompanionScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sceneId: CompanionSceneId,
  timeSec: number,
  opts?: SceneDrawOptions
): void {
  const lite = Boolean(opts?.lite);
  const t = timeSec * (opts?.speed ?? 1);
  ctx.save();
  switch (sceneId) {
    case 'meadow-clouds': drawMeadowClouds(ctx, w, h, t, lite); break;
    case 'highway-rush': drawHighwayRush(ctx, w, h, t, lite); break;
    case 'volcano-embers': drawVolcanoEmbers(ctx, w, h, t, lite); break;
    case 'deep-space': drawDeepSpace(ctx, w, h, t, lite); break;
    case 'ocean-waves': drawOceanWaves(ctx, w, h, t, lite); break;
    case 'desert-caravan': drawDesertCaravan(ctx, w, h, t, lite); break;
    case 'lantern-twilight': drawLanternTwilight(ctx, w, h, t, lite); break;
    case 'snowfall-pine': drawSnowfallPine(ctx, w, h, t, lite); break;
    case 'forest-fireflies': drawForestFireflies(ctx, w, h, t, lite); break;
    case 'rainy-city': drawRainyCity(ctx, w, h, t, lite); break;
    case 'science-grid': drawScienceGrid(ctx, w, h, t, lite); break;
    case 'tabletop-felt': drawTabletopFelt(ctx, w, h, t, lite); break;
  }
  ctx.restore();
}
