import { createServiceRoleClient, getSessionFromRequest } from '@/lib/admin-session';
import {
  appendImagesToContent,
  isCommunityCategory,
} from '@/lib/post-permissions';
import { sanitizePostBeforeSave } from '@/lib/seo-title-auto-fix';
import { revalidatePath } from 'next/cache';

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session?.id) {
      return Response.json({ error: '로그인이 필요합니다' }, { status: 401 });
    }

    const data = await request.json();
    const category = data.category as string;

    if (!isCommunityCategory(category) && data.status !== 'draft') {
      return Response.json({ error: '유효하지 않은 카테고리입니다' }, { status: 400 });
    }

    const postStatus = data.status === 'draft' ? 'draft' : 'active';
    const categoryValue = isCommunityCategory(category) ? category : 'free';

    // imageUrls는 posts 테이블 컬럼이 아니라 본문에 삽입하는 값이므로 미리 분리한다
    const { imageUrls: _imageUrls, ...restData } = data;
    const sanitized = sanitizePostBeforeSave({
      ...restData,
      category: categoryValue,
      content: appendImagesToContent(data.content || '', data.imageUrls || []),
    });
    const { _seoApplied, _seoChanges, ...postData } = sanitized;

    const supabase = createServiceRoleClient();
    const finalData = {
      ...postData,
      user_id: session.id,
      status: postStatus,
    };

    const { data: post, error: postError } = await supabase
      .from('posts')
      .insert([finalData])
      .select('id');

    if (postError) {
      console.error('[api/posts/create]', postError.message);
      return Response.json({ error: postError.message }, { status: 500 });
    }

    if (!post?.length) {
      return Response.json({ error: '게시글 작성에 실패했습니다.' }, { status: 500 });
    }

    const newPost = post[0];

    revalidatePath('/');
    revalidatePath('/community');
    revalidatePath(`/community/category/${category}`);
    revalidatePath(`/community/${newPost.id}`);

    return Response.json({ success: true, postId: newPost.id });
  } catch (error) {
    console.error('[api/posts/create]', error);
    return Response.json(
      { error: error instanceof Error ? error.message : '알 수 없는 오류' },
      { status: 500 }
    );
  }
}
