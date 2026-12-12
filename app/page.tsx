import { Contact } from "@/components/contact";
import { Hero } from "@/components/hero";
import { SiteFooter } from "@/components/site-footer";

export default function HomePage() {
  return (
    <>
      <main className="relative overflow-x-clip">
        <Hero />
        <Contact />
      </main>
      <SiteFooter />
    </>
  );
}
