import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { validateGarmentManifest } from '@/lib/aiGateway';
import { validateImageFile } from '@/lib/supabase';
import { LanguageProvider, useLanguage } from '@/contexts/LanguageContext';
import { TRANSLATIONS } from '@/i18n/translations';
import { OFFLINE_FALLBACK_CATALOGUE, CATALOGUE_CATEGORIES } from '@/data/fallbackCatalogue';
import { AuthPage } from '@/pages/AuthPage';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AuthProvider } from '@/contexts/AuthContext';
import { buildCouturePrompt, countWords } from '@/lib/promptBuilder';
import { LUXURY_WALLPAPERS } from '@/data/wallpapers';
import { CreatorSignature } from '@/components/CreatorSignature';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dir = 'ltr';
  document.documentElement.lang = 'en';
});

function LanguageProbe() {
  const { language, isRtl, setLanguage, t } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="rtl">{String(isRtl)}</span>
      <span data-testid="brand">{t('brand')}</span>
      <button type="button" onClick={() => setLanguage(language === 'en' ? 'ur' : 'en')}>
        Toggle
      </button>
    </div>
  );
}

describe('MIRÉVA AI Core Verification Suite', () => {
  it('rejects incomplete 3-piece outfit manifest when required dupatta is missing', () => {
    const manifest = validateGarmentManifest('three_piece_complete', [
      { slot: 'shirt', label: 'Shirt', category: 'Shalwar Kameez', required: true, sourceUrl: '/shirt.webp', status: 'missing' },
      { slot: 'trouser', label: 'Trouser', category: 'Trousers', required: true, sourceUrl: '/trouser.webp', status: 'missing' },
      { slot: 'dupatta', label: 'Dupatta', category: 'Traditional Outfits', required: true, status: 'missing' },
    ]);

    expect(manifest.validationStatus).toBe('incomplete');
    expect(manifest.missingComponents).toEqual(['Dupatta']);
  });

  it('validates complete 3-piece outfit manifest when all required components are attached', () => {
    const manifest = validateGarmentManifest('three_piece_complete', [
      { slot: 'shirt', label: 'Shirt', category: 'Shalwar Kameez', required: true, sourceUrl: '/shirt.webp', status: 'missing' },
      { slot: 'trouser', label: 'Trouser', category: 'Trousers', required: true, sourceUrl: '/trouser.webp', status: 'missing' },
      { slot: 'dupatta', label: 'Dupatta', category: 'Traditional Outfits', required: true, storagePath: 'uid/dupatta.jpg', status: 'missing' },
    ]);

    expect(manifest.validationStatus).toBe('validated');
    expect(manifest.missingComponents).toEqual([]);
  });

  it('enforces upload MIME type and file size security validation', () => {
    const badMime = new File(['hello world'.repeat(200)], 'script.svg', { type: 'image/svg+xml' });
    expect(validateImageFile(badMime)).toMatch(/Unsupported file format/i);

    const tinyCorrupt = new File(['x'], 'tiny.jpg', { type: 'image/jpeg' });
    expect(validateImageFile(tinyCorrupt)).toMatch(/corrupted or empty/i);

    const validJpg = new File([new Uint8Array(4096)], 'portrait.jpg', { type: 'image/jpeg' });
    expect(validateImageFile(validJpg)).toBeNull();
  });

  it('switches cleanly between English LTR and Urdu RTL localization', () => {
    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang').textContent).toBe('en');
    expect(screen.getByTestId('rtl').textContent).toBe('false');
    expect(document.documentElement.dir).toBe('ltr');
    expect(screen.getByTestId('brand').textContent).toBe(TRANSLATIONS.en.brand);

    fireEvent.click(screen.getByText('Toggle'));

    expect(screen.getByTestId('lang').textContent).toBe('ur');
    expect(screen.getByTestId('rtl').textContent).toBe('true');
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByTestId('brand').textContent).toBe(TRANSLATIONS.ur.brand);
  });

  it('provides substantial catalogue categories and offline fallback items', () => {
    expect(CATALOGUE_CATEGORIES.length).toBeGreaterThanOrEqual(20);
    expect(OFFLINE_FALLBACK_CATALOGUE.length).toBeGreaterThanOrEqual(6);
    expect(CATALOGUE_CATEGORIES).toContain('Pakistani Fashion');
    expect(CATALOGUE_CATEGORIES).toContain('Bridal Wear');
    expect(CATALOGUE_CATEGORIES).toContain('Modest Fashion');
  });

  it('renders AuthPage in English with real sign-in inputs', () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <AuthPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );

    expect(screen.getByText(/Sign In to MIRÉVA AI/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
  });

  it('blocks unauthenticated access inside ProtectedRoute', async () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <ProtectedRoute>
              <div>PRIVATE_WARDROBE_SECRET</div>
            </ProtectedRoute>
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );

    expect(await screen.findByText(/Sign In to Access Your Private Atelier/i)).toBeInTheDocument();
    expect(screen.queryByText('PRIVATE_WARDROBE_SECRET')).not.toBeInTheDocument();
  });

  it('automatically constructs detailed unstitched fabric couture prompts with identity lock and word count', () => {
    const prompt = buildCouturePrompt({
      personCategory: 'women',
      isUnstitchedMode: true,
      hasPersonalPhoto: true,
      components: [
        { slot: 'shirt', label: 'Shirt Fabric', category: 'Unstitched Fabric', required: true, sourceUrl: '/s.webp', color: 'Emerald', status: 'ready' },
        { slot: 'trouser', label: 'Trouser Fabric', category: 'Unstitched Fabric', required: true, sourceUrl: '/t.webp', status: 'ready' },
      ],
      tailoring: {
        shirtStyle: 'Straight Kameez',
        neckline: 'Embroidered V-Slit',
        trouserStyle: 'Cigarette Pants',
      },
      backdropName: 'Traditional Pakistani Haveli',
      occasion: 'Eid',
    });

    expect(prompt).toMatch(/preserving the subject's exact facial identity/i);
    expect(prompt).toMatch(/RAW UNSTITCHED FABRIC/i);
    expect(prompt).toMatch(/Straight Kameez/i);
    expect(prompt).toMatch(/Traditional Pakistani Haveli/i);
    expect(countWords(prompt)).toBeGreaterThan(30);
  });

  it('provides 12 curated luxury wallpaper scenes with unique IDs and valid local assets', () => {
    expect(LUXURY_WALLPAPERS.length).toBeGreaterThanOrEqual(12);
    const ids = new Set(LUXURY_WALLPAPERS.map((w) => w.id));
    expect(ids.size).toBe(LUXURY_WALLPAPERS.length);
    for (const wp of LUXURY_WALLPAPERS) {
      expect(wp.image.startsWith('/assets/')).toBe(true);
    }
  });

  it('renders the centered luxury CreatorSignature with exact required wording', () => {
    render(<CreatorSignature />);
    expect(screen.getByText('DESIGNED & CREATED BY')).toBeInTheDocument();
    expect(screen.getByText('SARDAR MOBEEN')).toBeInTheDocument();
    expect(screen.getByText('MOBEEN DIGITAL SOLUTIONS')).toBeInTheDocument();
  });
});
