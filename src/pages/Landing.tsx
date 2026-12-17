import { useNavigate } from 'react-router-dom';

export function LandingContent({ interactive = true }: { interactive?: boolean }) {
  const nav = useNavigate();
  const go = () => interactive && nav('/signin');
  return (
    <div className="landing" aria-hidden={!interactive}>
      <div className="landing-nav">
        <div className="landing-logo" />
        <div className="landing-links">
          <span>Nav 1</span>
          <span>Nav 2</span>
          <span>Nav 3</span>
          <span>Nav 4</span>
        </div>
        <div className="landing-actions">
          <button className="landing-signin" onClick={go} tabIndex={interactive ? 0 : -1}>Sign In</button>
          <button className="landing-join" onClick={go} tabIndex={interactive ? 0 : -1}>Join as a Creator</button>
        </div>
      </div>
      <div className="landing-hero">
        <div className="landing-eyebrow">PLACEHOLDER EYEBROW TEXT</div>
        <h1>Lo-Fi Dummy Headline Goes Here</h1>
        <p>Placeholder supporting copy for the dummy landing page. This text stands in for real messaging until content is finalized.</p>
        <div className="landing-ctas">
          <button className="landing-primary" onClick={go} tabIndex={interactive ? 0 : -1}>Get Started</button>
          <button className="landing-secondary" tabIndex={interactive ? 0 : -1}>Learn More</button>
        </div>
        <div className="landing-image">IMAGE PLACEHOLDER</div>
      </div>
    </div>
  );
}

export default function Landing() {
  return <LandingContent />;
}
