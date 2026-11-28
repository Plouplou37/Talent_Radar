import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui';

const NotFound = () => {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-6xl font-extrabold tracking-tight text-theme-primary tabular-nums">404</p>
      <h1 className="mt-3 text-xl font-bold text-content">This page is off the pitch</h1>
      <p className="mt-1.5 max-w-sm text-sm text-content-secondary">
        The address does not match any page, or the page belongs to another role of the demo.
      </p>
      <Button className="mt-6" onClick={() => navigate('/')}>
        Back to the home page
      </Button>
    </div>
  );
};

export default NotFound;
