import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { AppShell } from '@/components/AppShell';
import { ProtectedRoute } from '@/components/ProtectedRoute';

import { HomePage } from '@/pages/HomePage';
import { AuthPage } from '@/pages/AuthPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { VirtualTryOnPage } from '@/pages/VirtualTryOnPage';
import { FabricTailoringPage } from '@/pages/FabricTailoringPage';
import { CataloguePage } from '@/pages/CataloguePage';
import { WardrobePage } from '@/pages/WardrobePage';
import { BodyProfilePage } from '@/pages/BodyProfilePage';
import { StylistPage } from '@/pages/StylistPage';
import { BeautyStudioPage } from '@/pages/BeautyStudioPage';
import { PhotoshootPage } from '@/pages/PhotoshootPage';
import { PromptStudioPage } from '@/pages/PromptStudioPage';
import { AssistantPage } from '@/pages/AssistantPage';
import { EditorialPage } from '@/pages/EditorialPage';
import { MarketplacePage } from '@/pages/MarketplacePage';
import { SubscriptionsPage } from '@/pages/SubscriptionsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { AdminPage } from '@/pages/AdminPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppShell>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/catalogue" element={<CataloguePage />} />
              <Route path="/editorial" element={<EditorialPage />} />
              <Route path="/stylist" element={<StylistPage />} />
              <Route path="/try-on" element={<VirtualTryOnPage />} />
              <Route path="/fabric-studio" element={<FabricTailoringPage />} />
              <Route path="/beauty-studio" element={<BeautyStudioPage />} />
              <Route path="/photoshoot" element={<PhotoshootPage />} />
              <Route path="/prompt-studio" element={<PromptStudioPage />} />
              <Route path="/assistant" element={<AssistantPage />} />

              {/* Strictly Protected User Routes */}
              <Route
                path="/wardrobe"
                element={
                  <ProtectedRoute>
                    <WardrobePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/body-profile"
                element={
                  <ProtectedRoute>
                    <BodyProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/marketplace"
                element={
                  <ProtectedRoute>
                    <MarketplacePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/subscriptions"
                element={
                  <ProtectedRoute>
                    <SubscriptionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AppShell>
          <Toaster
            theme="dark"
            position="top-right"
            toastOptions={{
              style: {
                background: '#141418',
                border: '1px solid rgba(212, 174, 96, 0.3)',
                color: '#F5EFE6',
              },
            }}
          />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
