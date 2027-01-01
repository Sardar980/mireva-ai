export type WallpaperCategory =
  | 'All'
  | 'Fashion Studios'
  | 'Pakistani & South Asian'
  | 'Bridal & Palace'
  | 'Boutique & Hotel'
  | 'Runway & Minimalist'
  | 'Gardens & Outdoor';

export interface LuxuryWallpaper {
  id: string;
  name: string;
  nameUr: string;
  category: Exclude<WallpaperCategory, 'All'>;
  image: string;
  lighting: string;
  mood: string;
  tags: string[];
  recommendedFor: string[];
}

export const WALLPAPER_CATEGORIES: WallpaperCategory[] = [
  'All',
  'Fashion Studios',
  'Pakistani & South Asian',
  'Bridal & Palace',
  'Boutique & Hotel',
  'Runway & Minimalist',
  'Gardens & Outdoor',
];

export const LUXURY_WALLPAPERS: LuxuryWallpaper[] = [
  {
    id: 'luxury-fashion-studio',
    name: 'Luxury Obsidian Fashion Studio',
    nameUr: 'لگژری فیشن اسٹوڈیو',
    category: 'Fashion Studios',
    image: '/assets/backdrops/fashion-studio.webp',
    lighting: 'Directional Champagne Rim & Softbox Key',
    mood: 'High-fashion editorial contrast',
    tags: ['studio', 'black marble', 'editorial', 'couture', 'luxury'],
    recommendedFor: ['Formal Wear', 'Western Fashion', 'Luxury Wear'],
  },
  {
    id: 'neutral-luxury-studio',
    name: 'Neutral Venetian Plaster Studio',
    nameUr: 'نیوٹرل لگژری اسٹوڈیو',
    category: 'Fashion Studios',
    image: '/assets/backdrops/neutral-luxury.webp',
    lighting: 'Soft Diffused Beauty-Dish Daylight',
    mood: 'Timeless minimalist warmth',
    tags: ['neutral', 'ivory', 'plaster', 'photography studio', 'clean'],
    recommendedFor: ['Unstitched Tailoring', 'Casual Wear', 'Modest Fashion'],
  },
  {
    id: 'pro-editorial-studio',
    name: 'Haute Couture Atelier Backdrop',
    nameUr: 'پروفیشنل فوٹوگرافی اسٹوڈیو',
    category: 'Fashion Studios',
    image: '/assets/brand/mireva-hero-editorial.webp',
    lighting: 'Architectural Gold Accent Studio Light',
    mood: 'Magazine cover polish',
    tags: ['photography', 'atelier', 'magazine', 'spotlight'],
    recommendedFor: ['Formal Wear', 'Evening Wear', 'Menswear'],
  },
  {
    id: 'pakistani-haveli',
    name: 'Traditional Pakistani Haveli',
    nameUr: 'روایتی پاکستانی حویلی',
    category: 'Pakistani & South Asian',
    image: '/assets/backdrops/pakistani-haveli.webp',
    lighting: 'Golden Hour Brass Lanterns',
    mood: 'Lahore & Multan royal heritage',
    tags: ['haveli', 'pakistani', 'traditional', 'eid', 'heritage', 'arches'],
    recommendedFor: ['Pakistani Fashion', 'Eid Collections', 'Shalwar Kameez'],
  },
  {
    id: 'bridal-editorial',
    name: 'Bridal Floral Pavilion & Candelabra',
    nameUr: 'شاہی عروسی ایڈیٹوریل سیٹ',
    category: 'Bridal & Palace',
    image: '/assets/backdrops/bridal-editorial.webp',
    lighting: 'Warm Candlelight & Golden Sunbeams',
    mood: 'Opulent Nikah & Walima grandeur',
    tags: ['bridal', 'wedding', 'floral', 'ivory', 'gold', 'south asian'],
    recommendedFor: ['Bridal Wear', 'Wedding Wear', 'Lehenga'],
  },
  {
    id: 'luxury-palace',
    name: 'Royal Palace Grand Hall',
    nameUr: 'شاہی محل',
    category: 'Bridal & Palace',
    image: '/assets/backdrops/luxury-palace.webp',
    lighting: 'Grand Chandelier Sunbeams',
    mood: 'Imperial heritage couture',
    tags: ['palace', 'royal', 'chandelier', 'formal', 'wedding'],
    recommendedFor: ['Bridal Wear', 'Sherwani', 'Luxury Wear'],
  },
  {
    id: 'luxury-boutique',
    name: 'Milan & Paris Couture Boutique',
    nameUr: 'لگژری بوٹیک انٹیریئر',
    category: 'Boutique & Hotel',
    image: '/assets/backdrops/luxury-boutique.webp',
    lighting: 'Warm Recessed Travertine Gallery Light',
    mood: 'Quiet luxury atelier elegance',
    tags: ['boutique', 'travertine', 'paris', 'milan', 'interior', 'modern'],
    recommendedFor: ['Modest Fashion', 'Business Formal', 'Western Fashion'],
  },
  {
    id: 'luxury-hotel',
    name: 'Grand Five-Star Marble Hotel Lobby',
    nameUr: 'لگژری ہوٹل انٹیریئر',
    category: 'Boutique & Hotel',
    image: '/assets/backdrops/luxury-hotel.webp',
    lighting: 'Chandelier Ambient & Marble Reflections',
    mood: 'International evening gala',
    tags: ['hotel', 'marble', 'staircase', 'chandelier', 'evening'],
    recommendedFor: ['Evening Wear', 'Formal Suit', 'Luxury Wear'],
  },
  {
    id: 'fashion-runway',
    name: 'International Couture Runway',
    nameUr: 'انٹرنیشنل فیشن رن وے',
    category: 'Runway & Minimalist',
    image: '/assets/backdrops/fashion-runway.webp',
    lighting: 'Overhead Runway Spotlights & Gold Edge Glow',
    mood: 'High-impact fashion week debut',
    tags: ['runway', 'catwalk', 'fashion week', 'dramatic', 'spotlight'],
    recommendedFor: ['Couture', 'Bridal Showcase', 'Designer Wear'],
  },
  {
    id: 'modern-minimalist',
    name: 'Modern Minimalist Limestone Gallery',
    nameUr: 'جدید منیملسٹ گیلری',
    category: 'Runway & Minimalist',
    image: '/assets/backdrops/modern-minimalist.webp',
    lighting: 'Crisp Architectural Skylight',
    mood: 'Sculptural contemporary calm',
    tags: ['minimalist', 'limestone', 'arches', 'modern', 'daylight'],
    recommendedFor: ['Smart Casual', 'Summer Lawn', 'Modest Abaya'],
  },
  {
    id: 'heritage-garden',
    name: 'Mughal Heritage Courtyard Garden',
    nameUr: 'مغل ہیریٹیج گارڈن',
    category: 'Gardens & Outdoor',
    image: '/assets/backdrops/heritage-garden.webp',
    lighting: 'Golden Hour Sandstone Sun & Lanterns',
    mood: 'Romantic outdoor South Asian grandeur',
    tags: ['garden', 'outdoor', 'mughal', 'courtyard', 'nature', 'eid'],
    recommendedFor: ['Eid Collections', 'Summer Collections', 'Festive Wear'],
  },
  {
    id: 'couture-atelier-lounge',
    name: 'Private Couture Salon Lounge',
    nameUr: 'پرائیویٹ کوچور سیلون',
    category: 'Pakistani & South Asian',
    image: '/assets/brand/mireva-login-atelier.webp',
    lighting: 'Warm Sculpted Brass Atelier Glow',
    mood: 'Intimate designer fitting room',
    tags: ['salon', 'atelier', 'private', 'fitting', 'warm'],
    recommendedFor: ['Unstitched Tailoring', 'Waistcoat', 'Kurta'],
  },
];
