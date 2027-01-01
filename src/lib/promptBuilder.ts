import type { BodyProfile, GarmentComponentSpec, PersonCategory, TailoringConfig } from '@/types/mireva';

export interface PromptBuilderInput {
  personCategory: PersonCategory;
  modelPosture?: string;
  isUnstitchedMode: boolean;
  hasPersonalPhoto: boolean;
  components: GarmentComponentSpec[];
  accessories?: string[];
  tailoring?: Partial<TailoringConfig>;
  bodyProfile?: Partial<BodyProfile> | null;
  fashionCategory?: string;
  occasion?: string;
  backdropName?: string;
  backdropLighting?: string;
  lightingStyle?: string;
  cameraComposition?: string;
  language?: 'en' | 'ur' | 'roman_ur';
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Automatically composes a clear, structured, editorial couture AI prompt
 * from the user's guided studio selections so users never have to write
 * complex prompts manually (while staying 100% editable).
 */
export function buildCouturePrompt(input: PromptBuilderInput): string {
  const readyComponents = input.components.filter((c) => c.sourceUrl || c.storagePath);
  const audienceLabel =
    input.personCategory === 'women'
      ? "women's couture"
      : input.personCategory === 'men'
        ? "men's luxury tailoring"
        : "children's festive couture";

  const sections: string[] = [];

  // 1. Identity & Subject Lock
  if (input.hasPersonalPhoto) {
    sections.push(
      `Transform the uploaded ${audienceLabel} personal photograph while strictly preserving the subject's exact facial identity, facial features, skin tone, hair, natural expression, and body proportions${input.modelPosture ? ` (${input.modelPosture})` : ''}.`
    );
  } else {
    sections.push(
      `Create a photorealistic ${audienceLabel} lookbook presentation${input.modelPosture ? ` (${input.modelPosture})` : ''}.`
    );
  }

  // 2. Unstitched Fabric Transformation vs. Stitched Outfit Try-On
  if (input.isUnstitchedMode) {
    const fabricList = readyComponents.map((c) => {
      const attrs = [c.color, c.print, c.embroidery, c.border].filter(Boolean).join(', ');
      return `${c.label}${attrs ? ` [${attrs}]` : ''}`;
    });
    sections.push(
      `Transform the uploaded RAW UNSTITCHED FABRIC photographs (${fabricList.join('; ') || 'unstitched Pakistani suite'}) into a realistically tailored, fully stitched complete outfit. Strictly preserve every original fabric color, embroidery pattern, printed motif, border, lace detail, and textile texture without inventing unrelated prints.`
    );
  } else if (readyComponents.length > 0) {
    const garmentList = readyComponents.map((c) => {
      const attrs = [c.color, c.print, c.embroidery].filter(Boolean).join(', ');
      return `${c.label}${attrs ? ` (${attrs})` : ''}`;
    });
    sections.push(
      `Dress the subject in a cohesive complete outfit composed of: ${garmentList.join(', ')}. Preserve exact garment colors, embroidery motifs, borders, drape, and realistic tailoring fit.`
    );
  }

  // 3. Tailoring Specifications
  if (input.tailoring) {
    const t = input.tailoring;
    const tailoringParts = [
      t.shirtStyle ? `Silhouette: ${t.shirtStyle}` : '',
      t.shirtLength ? `Length: ${t.shirtLength}` : '',
      t.neckline ? `Neckline/Collar: ${t.neckline}` : '',
      t.sleeveStyle ? `Sleeves: ${t.sleeveStyle}` : '',
      t.cuffs ? `Cuffs: ${t.cuffs}` : '',
      t.hem ? `Hem/Border: ${t.hem}` : '',
      t.trouserStyle ? `Trouser/Shalwar: ${t.trouserStyle}` : '',
      t.dupattaStyle && input.personCategory !== 'men' ? `Dupatta/Shawl Drape: ${t.dupattaStyle}` : '',
      t.embroideryPlacement ? `Embroidery Placement: ${t.embroideryPlacement}` : '',
      t.borderPlacement ? `Border Placement: ${t.borderPlacement}` : '',
      t.fitPreference ? `Fit: ${t.fitPreference}` : '',
    ].filter(Boolean);

    if (tailoringParts.length > 0) {
      sections.push(`Tailoring details — ${tailoringParts.join('; ')}.`);
    }
  }

  // 4. Optional Saved Fit Guidance (Non-Inferred User Measurements)
  if (input.bodyProfile?.preferred_fit || input.bodyProfile?.preferred_size) {
    const fitBits = [
      input.bodyProfile.preferred_size ? `size ${input.bodyProfile.preferred_size}` : '',
      input.bodyProfile.preferred_fit ? `${input.bodyProfile.preferred_fit.replace('_', ' ')} drape` : '',
    ].filter(Boolean);
    if (fitBits.length > 0) {
      sections.push(`Follow user's saved fit preference: ${fitBits.join(', ')}.`);
    }
  }

  // 5. Accessories & Finishing
  if (input.accessories && input.accessories.length > 0) {
    sections.push(`Coordinate finishing accessories: ${input.accessories.join(', ')}.`);
  }

  // 6. Category, Occasion, Scene & Photography Style
  const contextBits = [
    input.fashionCategory ? `${input.fashionCategory} aesthetic` : '',
    input.occasion ? `styled for ${input.occasion}` : '',
    input.backdropName ? `set in ${input.backdropName}` : '',
    input.lightingStyle || input.backdropLighting
      ? `with ${input.lightingStyle || input.backdropLighting} lighting`
      : '',
    input.cameraComposition ? `captured in ${input.cameraComposition}` : '',
  ].filter(Boolean);

  if (contextBits.length > 0) {
    sections.push(`Editorial setting: ${contextBits.join(', ')}. Ultra-crisp luxury fashion photography, natural fabric shadows, zero watermarks.`);
  }

  return sections.join(' ');
}
