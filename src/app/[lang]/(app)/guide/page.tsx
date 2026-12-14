import { ProfileGuidePage } from '@/features/Profile/ProfileGuidePage';
import { tracePage } from '@/lib/pageLoadTrace';
import { pageTitle } from '@/lib/pageTitle';

export const generateMetadata = pageTitle('guide', '/guide');

async function GuideRoute() {
  return <ProfileGuidePage />;
}

export default tracePage('guide', GuideRoute);
