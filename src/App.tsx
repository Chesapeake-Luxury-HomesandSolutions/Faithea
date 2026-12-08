import HeroSection from './components/HeroSection';
import StyleMarquee from './components/StyleMarquee';
import AboutSection from './components/AboutSection';
import ServicesSection from './components/ServicesSection';
import ResourcesSection from './components/ResourcesSection';
import Footer from './components/Footer';
import ChatPanel from './components/ChatPanel';

export default function App() {
  return (
    <main className="bg-[#0C0C0C]" style={{ overflowX: 'clip' }}>
      <HeroSection />
      <StyleMarquee />
      <AboutSection />
      <ServicesSection />
      <ResourcesSection />
      <Footer />
      <ChatPanel />
    </main>
  );
}
