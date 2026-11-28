import { LESSONS } from "@/data/lessons";
import { Onboarding } from "@/components/Onboarding";

/** First-visit setup (Home sends new learners here until their profile says onboarded). */
export default function WelcomePage() {
  return <Onboarding firstLessonSlug={LESSONS[0].slug} />;
}
