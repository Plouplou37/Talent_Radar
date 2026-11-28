import { BrowserRouter } from 'react-router-dom';
import { MetaProvider } from '@/entities/meta';
import { RecruiterProvider } from '@/entities/recruiter';
import { ViewerProvider } from '@/entities/viewer';
import { AppToaster } from './providers/AppToaster';
import { AppRouter } from './router/AppRouter';

// The sports and the demo personas first (MetaProvider), then who is looking
// (ViewerProvider), then the recruiter's account (RecruiterProvider).
const App = () => (
  <BrowserRouter>
    <MetaProvider>
      <ViewerProvider>
        <RecruiterProvider>
          <div className="App min-h-screen">
            <AppRouter />
            <AppToaster />
          </div>
        </RecruiterProvider>
      </ViewerProvider>
    </MetaProvider>
  </BrowserRouter>
);

export default App;
