import IconHidden from '@/components/icons/IconHidden';
import Tooltip from '@/components/Tooltip';
import { HIDDEN_FROM_LISTS_DESCRIPTION } from '@/category/visibility';

// Mirrors PhotoVisibilityIcon for categories: hidden albums / tags are
// still listed in admin so they can be restored, but flagged inline.
export default function AdminHiddenIcon() {
  return (
    <Tooltip content={HIDDEN_FROM_LISTS_DESCRIPTION} supportMobile>
      <IconHidden size={16} className="translate-y-[0.5px]" />
    </Tooltip>
  );
}
