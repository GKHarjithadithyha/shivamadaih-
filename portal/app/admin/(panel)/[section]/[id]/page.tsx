import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { ActionForm } from "@/components/admin/action-form";
import { PostEditor } from "@/components/admin/post-editor";
import { PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { deletePost } from "@/modules/cms/actions";
import { getPost, listTags } from "@/modules/cms/queries";
import { isSectionKey, sectionForPost, SECTIONS } from "@/modules/cms/sections";

export const metadata: Metadata = { title: "Edit content" };

export default async function EditPostPage({
  params,
  searchParams,
}: PageProps<"/admin/[section]/[id]">) {
  const { section, id } = await params;
  if (!isSectionKey(section)) notFound();
  await requireStaffPage("cms:edit");
  const [post, tags, query] = await Promise.all([getPost(id), listTags(), searchParams]);
  if (!post) notFound();
  // A completed project keeps its id, so old links to it still work.
  const home = sectionForPost(post);
  if (home !== section) redirect(`/admin/${home}/${id}`);

  return (
    <>
      <PageHeader title={`Edit ${SECTIONS[section].singular}`}>
        <ActionForm
          action={deletePost}
          className="inline"
          danger
          submitLabel="Delete"
          confirm={{
            title: "Delete permanently?",
            body: "This cannot be recovered. To only hide it, archive it instead. Its photographs stay in the media library.",
          }}
        >
          <input type="hidden" name="id" value={post.id} />
        </ActionForm>
      </PageHeader>
      {/* The key reloads the form with the saved version after every save. */}
      <PostEditor
        key={post.updated_at}
        section={section}
        post={post}
        tags={tags}
        startCompleting={section === "upcoming-projects" && query.complete === "1"}
      />
    </>
  );
}
