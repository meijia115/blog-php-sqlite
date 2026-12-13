<!-- 日志正文插图纯图灯箱（极简书斋风：仅展示插图本身，不展示标题、描述与 EXIF） -->
<div id="post-lightbox" class="post-lightbox hidden" role="dialog" aria-modal="true" aria-hidden="true" aria-label="插图预览">
  <button type="button" class="post-lightbox-close" onclick="closePostLightbox()" aria-label="关闭大图"><i class="ph ph-x"></i></button>
  <button type="button" class="post-lightbox-nav post-lightbox-prev" onclick="postLightboxPrev(event)" aria-label="上一张"><i class="ph ph-caret-left"></i></button>
  <div class="post-lightbox-frame">
    <img src="" alt="" class="post-lightbox-img">
    <div class="lightbox-loading" role="status" aria-live="polite">
      <i class="ph ph-spinner lightbox-spinner" aria-hidden="true"></i>
      <span class="lightbox-loading-text">图片加载中…</span>
    </div>
  </div>
  <button type="button" class="post-lightbox-nav post-lightbox-next" onclick="postLightboxNext(event)" aria-label="下一张"><i class="ph ph-caret-right"></i></button>
</div>
