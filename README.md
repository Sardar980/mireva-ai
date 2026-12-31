# MIRÉVA AI — Your Personal Fashion Universe

**Created by Sardar Mobeen • Mobeen Digital Solutions**

MIRÉVA AI is a full-stack luxury AI fashion technology ecosystem designed for international and Pakistani couture, featuring Virtual Try-On with complete-outfit manifest validation, a Pakistani Unstitched Fabric Tailoring Studio, Private Digital Wardrobe, Personal Body & Size Profile, AI Personal Stylist, Beauty & Personal Look Studio, Luxury Photoshoot & Background Studio, English/Urdu/Roman Urdu Prompt Studio, Bilingual AI Assistant, Live Fashion Journal, Marketplace, Subscriptions, Role-Based Admin Control Center, PWA offline support, and a signed Android APK built with Capacitor.

## Architecture & Stack
- **Frontend:** React 19, TypeScript 5, Vite 6, Tailwind CSS 4, React Router 7, Zod, Sonner
- **Backend & Database:** Supabase Auth, PostgreSQL (22 isolated `mireva_*` tables with Row Level Security), Private Storage Buckets (`mireva-user-photos`, `mireva-garments`, `mireva-generated-looks`, `mireva-avatars`) with signed URLs, Supabase Edge Functions (`mireva-ai-gateway`, `mireva-delete-account`, `mireva-content-refresh`)
- **Localization:** Complete English (LTR) and Urdu (`ur`, RTL, Noto Nastaliq Urdu) experience
- **Mobile:** Capacitor 6 Android Application (`com.sardarmobeen.mirevaai`)
- **Web Hosting:** Vercel

## Live AI Provider & Payment Configuration
MIRÉVA AI **never simulates fake AI photographs or fake payment completions**.
To activate live AI generation and bilingual AI chat, configure one or more server-side secrets in Supabase Edge Functions (`supabase secrets set`) or Vercel Environment Variables:
- `MIREVA_AI_PROVIDER` (`gemini` | `openai` | `fal` | `replicate`)
- `GEMINI_API_KEY` (Bilingual AI Assistant & multimodal analysis)
- `OPENAI_API_KEY` (Assistant & image editing)
- `FAL_KEY` or `REPLICATE_API_TOKEN` (Dedicated IDM-VTON / CatVTON identity-preserving virtual try-on)

To activate live Marketplace & Subscription payments:
- Pakistan: `JAZZCASH_MERCHANT_ID` + `JAZZCASH_INTEGRITY_SALT`, `EASYPAISA_STORE_ID` + `EASYPAISA_HASH_KEY`, `PAYFAST_MERCHANT_ID` + `PAYFAST_SECURED_KEY`
- International: `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`

## Scripts
```bash
npm run dev           # Start local Vite dev server
npm run typecheck     # Strict TypeScript verification
npm run lint          # ESLint check
npm run test          # Vitest automated suite
npm run build         # Production web build
npm run cap:sync      # Sync web build into Capacitor Android
```

---
*Created by Sardar Mobeen • Mobeen Digital Solutions*
