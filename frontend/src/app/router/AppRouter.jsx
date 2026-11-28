import { Route, Routes } from 'react-router-dom';
import { CheckoutDemoPage } from '@/pages/checkout-demo';
import { CheckoutReturnPage } from '@/pages/checkout-return';
import { ClubPage } from '@/pages/club';
import { ClubsPage } from '@/pages/clubs';
import { ContactsPage } from '@/pages/contacts';
import { DiscoverPage } from '@/pages/discover';
import { HomePage } from '@/pages/home';
import { MatchDetailPage } from '@/pages/match-detail';
import { MatchNewPage } from '@/pages/match-new';
import { MatchesPage } from '@/pages/matches';
import { NotFoundPage } from '@/pages/not-found';
import { PlayerPage } from '@/pages/player';
import { PricingPage } from '@/pages/pricing';
import { ShortlistPage } from '@/pages/shortlist';
import { AppLayout } from '@/widgets/app-layout';

export const AppRouter = () => (
  <Routes>
    {/* The demo checkout stands for the payment provider's page: no application bar. */}
    <Route path="/checkout/demo" element={<CheckoutDemoPage />} />

    <Route element={<AppLayout />}>
      <Route path="/" element={<HomePage />} />
      <Route path="/discover" element={<DiscoverPage />} />
      <Route path="/players/:playerId" element={<PlayerPage />} />
      <Route path="/matches" element={<MatchesPage />} />
      <Route path="/matches/new" element={<MatchNewPage />} />
      <Route path="/matches/:matchId" element={<MatchDetailPage />} />
      <Route path="/clubs" element={<ClubsPage />} />
      <Route path="/clubs/:clubId" element={<ClubPage />} />
      <Route path="/shortlist" element={<ShortlistPage />} />
      <Route path="/contacts" element={<ContactsPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/checkout/return" element={<CheckoutReturnPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
);
