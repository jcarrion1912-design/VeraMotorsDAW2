
import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="auth-layout">

      <video
        className="auth-video-background"
        autoPlay
        muted
        loop
        playsInline
      >
        <source
          src="/videos/auto-fondo.mp4"
          type="video/mp4"
        />
      </video>

      <div className="auth-video-overlay"></div>

      <div className="auth-content">
        <Outlet />
      </div>

    </div>
  );
}
