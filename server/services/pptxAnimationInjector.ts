/**
 * @file server/services/pptxAnimationInjector.ts
 * Post-processes generated `.pptx` zip buffers using `jszip` to inject valid
 * PowerPoint OOXML `<p:transition>` slide transitions (`push` / `fade` / `zoom`)
 * and automatic staggered `<p:timing>` fade-in entrance animations on slide
 * elements so downloaded PowerPoint files animate smoothly in Slide Show mode.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import JSZip from 'jszip';

export type PptxTransitionKind = 'slide' | 'fade' | 'zoom';

function buildTransitionXml(kind: PptxTransitionKind): string {
  if (kind === 'fade') {
    return '<p:transition spd="med"><p:fade/></p:transition>';
  }
  if (kind === 'zoom') {
    return '<p:transition spd="med"><p:zoom dir="in"/></p:transition>';
  }
  return '<p:transition spd="med"><p:push dir="l"/></p:transition>';
}

/** Extracts shape & picture `spid` numbers from `<p:sp>` and `<p:pic>` elements on a slide. */
function extractAnimatableShapeIds(slideXml: string): number[] {
  const ids: number[] = [];
  const seen = new Set<number>();
  // Match <p:sp> or <p:pic> non-visual properties cNvPr id="..."
  const re = /<p:(?:nvSpPr|nvPicPr|nvGraphicFramePr)>\s*<p:cNvPr\b[^>]*\bid="(\d+)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(slideXml)) !== null) {
    const id = Number(match[1]);
    if (Number.isFinite(id) && id > 1 && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  // Skip the first decorative top hairline / footer bar if there are many elements, cap at 10 animated blocks
  const meaningful = ids.length > 4 ? ids.slice(2, 12) : ids.slice(0, 10);
  return meaningful;
}

/**
 * Builds valid OOXML `<p:timing>` with automatic staggered entrance fade effects
 * triggered on slide entry (`nodeType="withEffect"` inside the main `seq` node)
 * so elements glide in smoothly without requiring extra manual clicks.
 */
function buildTimingXml(shapeIds: number[]): string {
  if (shapeIds.length === 0) return '';

  let nextId = 3;
  const parBlocks = shapeIds.map((spid, idx) => {
    const parOuter = nextId++;
    const parInner = nextId++;
    const parEffect = nextId++;
    const setId = nextId++;
    const animId = nextId++;
    const delayMs = 90 + idx * 95;
    return [
      `<p:par><p:cTn id="${parOuter}" fill="hold">`,
      `<p:stCondLst><p:cond delay="0"/></p:stCondLst>`,
      `<p:childTnLst><p:par><p:cTn id="${parInner}" fill="hold">`,
      `<p:stCondLst><p:cond delay="${delayMs}"/></p:stCondLst>`,
      `<p:childTnLst><p:par><p:cTn id="${parEffect}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="withEffect">`,
      `<p:stCondLst><p:cond delay="0"/></p:stCondLst>`,
      `<p:childTnLst>`,
      `<p:set><p:cBhvr><p:cTn id="${setId}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>`,
      `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>`,
      `<p:to><p:strVal val="visible"/></p:to></p:set>`,
      `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${animId}" dur="360"/>`,
      `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cBhvr></p:animEffect>`,
      `</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`,
    ].join('');
  });

  return [
    '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>',
    '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>',
    parBlocks.join(''),
    '</p:childTnLst></p:cTn>',
    '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>',
    '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst>',
    '</p:seq>',
    '</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>',
  ].join('');
}

/**
 * Injects native OOXML slide transitions and staggered entrance animations into
 * every slide inside a `pptxgenjs` `.pptx` zip archive.
 */
export async function injectPptxAnimations(
  pptxBuffer: Buffer,
  transition: PptxTransitionKind = 'slide'
): Promise<Buffer> {
  const zip = await JSZip.loadAsync(pptxBuffer);
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  const transitionXml = buildTransitionXml(transition);

  for (const slidePath of slidePaths) {
    const entry = zip.file(slidePath);
    if (!entry) continue;
    let xml = await entry.async('string');
    if (!xml.includes('</p:sld>')) continue;

    // Remove any existing transition/timing nodes before injecting cleanly in OOXML order
    xml = xml.replace(/<p:transition\b[\s\S]*?<\/p:transition>/g, '');
    xml = xml.replace(/<p:timing\b[\s\S]*?<\/p:timing>/g, '');

    const shapeIds = extractAnimatableShapeIds(xml);
    const timingXml = buildTimingXml(shapeIds);

    // Insert strictly before <p:extLst> (if present) or </p:sld>
    const injection = `${transitionXml}${timingXml}`;
    if (xml.includes('<p:extLst')) {
      xml = xml.replace('<p:extLst', `${injection}<p:extLst`);
    } else {
      xml = xml.replace('</p:sld>', `${injection}</p:sld>`);
    }
    zip.file(slidePath, xml);
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
