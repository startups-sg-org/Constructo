import BenefitsSection from "./components/BenefitsSection";
import CTASection from "./components/CTASection";
import FeaturesSection from "./components/FeaturesSection";
import HeroSection from "./components/HeroSection";
import HowItWorksSection from "./components/HowItWorksSection";

export default function HomePage() {
    return (
        <main className="min-w-0 bg-[#fafcfa] text-foreground-strong">
            <HeroSection />
            <FeaturesSection />
            <HowItWorksSection />
            <BenefitsSection />
            <CTASection />
        </main>
    );
}
