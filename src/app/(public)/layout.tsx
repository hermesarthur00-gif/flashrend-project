import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";
import { SupportChat } from "@/components/support-chat";
import { BackToTop } from "@/components/landing/back-to-top";
import { ScrollAnimations } from "@/components/landing/scroll-animations";
import { Track } from "@/components/track";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <ScrollAnimations>
      <SiteHeader />
      <main className="overflow-x-clip">{children}</main>
      <SiteFooter />
      <BackToTop />
      <SupportChat />
      <Track />
    </ScrollAnimations>
  );
}
