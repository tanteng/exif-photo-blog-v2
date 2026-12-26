import AdminTagsTable from '@/admin/AdminTagsTable';
import AppGrid from '@/components/AppGrid';
import { getUniqueTags } from '@/photo/query';
import { getHiddenTags } from '@/tag/hidden-query';

export default async function AdminTagsPage() {
  const [tags, hiddenTags] = await Promise.all([
    getUniqueTags(true).catch(() => []),
    getHiddenTags().catch(() => []),
  ]);

  return (
    <AppGrid
      contentMain={
        <div className="space-y-6">
          <div className="space-y-4">
            <AdminTagsTable {...{ tags, hiddenTags }} />
          </div>
        </div>}
    />
  );
}
