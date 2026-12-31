import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-20 text-center space-y-5">
      <div className="flex justify-center">
        <BrandMark size="lg" />
      </div>
      <h1 className="font-editorial text-4xl font-semibold text-[#FBF7F0]">404 — Page Not Found</h1>
      <p className="text-sm text-[#9C9386]">
        The couture salon page you requested does not exist or has moved.
      </p>
      <Link to="/" className="btn-gold inline-block rounded-xl px-6 py-2.5 text-xs">
        Return to MIRÉVA AI Home
      </Link>
    </div>
  );
}
