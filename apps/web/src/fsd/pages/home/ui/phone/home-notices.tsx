import { InstallAppCard } from "@/widgets/app-install"

import { PromoCodeBanners } from "../promo-codes/promo-code-banners"
import { V2SurveyBanner } from "../survey/v2-survey-banner"
import { WhatsNewCard } from "../whats-new/whats-new-card"

/**
 * The phone Home's notices, one at a time: the survey, then promo codes, then What's new, then
 * Install app. Each one renders nothing while it has nothing to say (or was dismissed), so the
 * first element here is the most important notice left; CSS hides the rest until it is dismissed.
 * With none, the wrapper collapses.
 */
export function HomeNotices() {
  return (
    <div className="empty:hidden [&>*~*]:hidden" data-testid="home-notices">
      <V2SurveyBanner />
      <PromoCodeBanners />
      <WhatsNewCard />
      <InstallAppCard />
    </div>
  )
}
