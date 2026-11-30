import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AdminDashboardPage } from './admin/AdminDashboardPage';
import { AuthProvider } from './auth/AuthContext';
import { SeoHead } from './components/SeoHead';
import { MainLayout } from './layouts/MainLayout';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import {
  AboutPage,
  AdvertisingPolicyPage,
  ContactPage,
  DisclaimerPage,
  PrivacyPage,
  TermsPage,
} from './pages/LegalAndInfoPages';
import {
  CreateAdPage,
  EditAdPage,
  LoginPage,
  MemberSectionPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from './pages/MemberAndAdPages';
import { GovernorateListingsPage, LocationsDirectoryPage } from './pages/LocationsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { PropertyDetailsPage } from './pages/PropertyDetailsPage';
import { SearchPage } from './pages/SearchPage';

const SECRET_ADMIN_PATH =
  import.meta.env.VITE_ADMIN_ROUTE_PATH || '/portal-ops-shareek';

const PrivateNoIndex: React.FC<{
  title: string;
  path: string;
  children: React.ReactNode;
}> = ({ title, path, children }) => (
  <>
    <SeoHead
      title={`${title} | ShareEK – شريك العقاري`}
      description="صفحة خاصة لإدارة الحساب أو الإعلانات العقارية على منصة شريك العقاري."
      canonicalPath={path}
      noindex
    />
    {children}
  </>
);

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/properties/:id" element={<PropertyDetailsPage />} />
            <Route
              path="/ads/new"
              element={
                <PrivateNoIndex title="إضافة إعلان عقاري" path="/ads/new">
                  <CreateAdPage />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/ads/:id/edit"
              element={
                <PrivateNoIndex title="تعديل الإعلان العقاري" path="/ads/new">
                  <EditAdPage />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/register"
              element={
                <PrivateNoIndex title="تسجيل عضو جديد" path="/register">
                  <RegisterPage />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/login"
              element={
                <PrivateNoIndex title="تسجيل الدخول" path="/login">
                  <LoginPage />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/verify-email"
              element={
                <PrivateNoIndex title="تفعيل البريد الإلكتروني" path="/verify-email">
                  <VerifyEmailPage />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/reset-password"
              element={
                <PrivateNoIndex title="إعادة تعيين كلمة المرور" path="/reset-password">
                  <ResetPasswordPage />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/dashboard"
              element={
                <PrivateNoIndex title="لوحة تحكم العضو" path="/dashboard">
                  <MemberSectionPage
                    defaultTab="overview"
                    title="لوحة تحكم العضو"
                    description="متابعة إحصائيات الإعلانات والاستفسارات الواردة وطلبات الترقية وحالة الحساب."
                  />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/my-ads"
              element={
                <PrivateNoIndex title="إعلاناتي العقارية" path="/my-ads">
                  <MemberSectionPage
                    defaultTab="ads"
                    title="إعلاناتي العقارية"
                    description="إدارة الإعلانات المنشورة والمسودات والأرشفة وطلبات الترقية للباقات المدفوعة."
                  />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/favorites"
              element={
                <PrivateNoIndex title="العقارات المحفوظة" path="/favorites">
                  <FavoritesPage />
                </PrivateNoIndex>
              }
            />
            <Route
              path="/profile"
              element={
                <PrivateNoIndex title="الملف الشخصي" path="/profile">
                  <MemberSectionPage
                    defaultTab="profile"
                    title="الملف الشخصي"
                    description="تحديث الاسم الكامل ورقم الهاتف ونوع العضوية."
                  />
                </PrivateNoIndex>
              }
            />
            <Route path="/locations" element={<LocationsDirectoryPage />} />
            <Route path="/gov/:govSlug" element={<GovernorateListingsPage />} />
            <Route path="/gov/:govSlug/:citySlug" element={<GovernorateListingsPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/disclaimer" element={<DisclaimerPage />} />
            <Route path="/ad-policy" element={<AdvertisingPolicyPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route
              path={SECRET_ADMIN_PATH}
              element={
                <PrivateNoIndex title="لوحة الإدارة" path={SECRET_ADMIN_PATH}>
                  <AdminDashboardPage />
                </PrivateNoIndex>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
