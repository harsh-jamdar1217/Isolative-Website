/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {pcDemo,connected,rehearsing,samples,switchCatalog} from './data/staging';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { RouteMetadata } from './components/RouteMetadata';
import { PrivacyPage, NotFoundPage } from './pages/InformationPages';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ScrollToTop } from './components/ScrollToTop';

import { HomePage } from './pages/HomePage';
import { ErrorBoundary } from './components/ErrorBoundary';

const AdminPage = lazy(() => import('./admin/AdminPage'));
const AboutPage = lazy(() => import('./pages/AboutPage').then(m => ({ default: m.AboutPage })));
const ServiceDetailPage = lazy(() => import('./pages/ServiceDetailPage').then(m => ({ default: m.ServiceDetailPage })));
const ServicesPage = lazy(() => import('./pages/ServicesPage').then(m => ({ default: m.ServicesPage })));
const IndustriesPage = lazy(() => import('./pages/IndustriesPage').then(m => ({ default: m.IndustriesPage })));
const EquipmentPage = lazy(() => import('./pages/EquipmentPage').then(m => ({ default: m.EquipmentPage })));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then(m => ({ default: m.ProjectsPage })));
const CareersPage = lazy(() => import('./pages/CareersPage').then(m => ({ default: m.CareersPage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then(m => ({ default: m.ContactPage })));

export default function App() {
  if (/^\/admin\/?$/.test(window.location.pathname)) {
    return <ErrorBoundary><Suspense fallback={<p role="status">Loading staff portal…</p>}><AdminPage/></Suspense></ErrorBoundary>;
  }
  return (
    <ErrorBoundary>
      <BrowserRouter>
        {/* Scroll restoration helper */}
        <ScrollToTop />
        <RouteMetadata />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed top-0 left-0 z-[80] bg-white text-blue-900 focus:p-4">Skip to main content</a>

        <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] selection:bg-[#EA580C] selection:text-white">
          {/* Consistent Corporate Navigation Header across all pages */}
          {pcDemo && <aside className="staging-bar">
            <strong>Client demo</strong><span>Sample data · No email delivery</span>
            <a href="/admin">Admin sign-in</a>
          </aside>}
          {!pcDemo&&rehearsing&&<aside className="staging-bar">
            <strong>Test session</strong><span>{samples?'Sample catalog':'Published catalog'} · Forms stay in this tab</span>
            {connected && <button type="button" onClick={switchCatalog}>{samples?'View published data':'View samples'}</button>}
            {connected && <a href="/admin">Staff sign-in</a>}
          </aside>}
          <Header />

          {/* Dynamic Multi-Page Content Area */}
          <main id="main-content" tabIndex={-1} className="flex-1 min-w-0">
            <Suspense fallback={<p role="status" className="p-10 text-center">Loading page…</p>}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/services/:id" element={<ServiceDetailPage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/industries" element={<IndustriesPage />} />
                <Route path="/industries-we-serve" element={<Navigate to="/industries" replace />} />
                <Route path="/equipment" element={<EquipmentPage />} />
                <Route path="/our-equipment" element={<Navigate to="/equipment" replace />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/careers" element={<CareersPage />} />
                <Route path="/contact" element={<ContactPage />} />

                <Route path="/privacy-policy" element={<PrivacyPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>

          {/* Consistent Corporate Footer across all pages */}
          <Footer />
        </div>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
