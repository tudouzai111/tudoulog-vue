<script lang="ts" setup>
import { SOCIAL_LINKS } from '@/constants/social.ts'
const socialLinks = SOCIAL_LINKS
</script>

<template>
  <transition-group appear class="about-page" name="list" tag="div">
    <!-- 关于博客 -->
    <section key="1" aria-labelledby="about-title" class="about-card">
      <h2 id="about-title" class="about-title">
        <span class="cool-title">关于土豆博客</span>
      </h2>
      <div class="about-content">
        <p class="intro">一个纯静态个人博客项目</p>

        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">GitHub项目地址</span>
            <a
              class="info-link"
              href="https://github.com/your-name/tudoulog-vue"
              rel="noopener noreferrer"
              target="_blank"
            >
              github.com/your-name/tudoulog-vue
            </a>
          </div>
          <div class="info-item">
            <span class="info-label">Gitee项目地址</span>
            <a
              class="info-link"
              href="https://gitee.com/your-name/tudoulog-vue"
              rel="noopener noreferrer"
              target="_blank"
            >
              gitee.com/your-name/tudoulog-vue
            </a>
          </div>
          <div class="info-item">
            <span class="info-label">博客地址</span>
            <a
              class="info-link"
              href="https://your-blog.pages.dev/"
              rel="noopener noreferrer"
              target="_blank"
            >
              your-blog.pages.dev
            </a>
          </div>

          <div class="info-item">
            <span class="info-label">联系方式</span>
            <span class="info-value">you@example.com</span>
          </div>
        </div>

        <div class="social-links">
          <a
            v-for="link in socialLinks"
            :key="link.name"
            :aria-label="link.name"
            :href="link.url"
            class="social-link"
            rel="noopener noreferrer"
            target="_blank"
          >
            <svg class="social-icon" :fill="link.filled ? 'currentColor' : 'none'" :stroke="link.filled ? 'none' : 'currentColor'" stroke-linecap="round" stroke-linejoin="round" :stroke-width="link.filled ? 0 : 2" viewBox="0 0 24 24">
              <path :d="link.icon" />
            </svg>
            {{ link.name }}
          </a>
        </div>
      </div>
    </section>

    <section key="2" aria-labelledby="about-title" class="about-card">
      <h2 id="about-title" class="about-title">
        <span class="cool-title">关于我</span>
      </h2>
      <div class="about-content">
        <p class="intro">在这里介绍一下你自己吧（编辑 src/views/AboutPage.vue 修改这段文字）</p>
      </div>
    </section>

    <section key="3" aria-labelledby="about-title" class="about-card">
      <h2 id="about-title" class="about-title">
        <span class="cool-title">关于资源</span>
      </h2>
      <div class="about-content">
        <p class="intro">
          站点图标、首页头像与文章封面都在 public/img/ 下，替换成你自己的图片即可。
        </p>
      </div>
    </section>
  </transition-group>
</template>

<style scoped>
.about-page {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  max-width: 800px;
  margin: 0 auto;
}

.about-card {
  background: var(--off-white);
  border-radius: var(--border-radius);
  padding: var(--spacing-lg);
  border: var(--border);
  box-shadow: var(--shadow);
  transition: var(--transition);
}

.about-card:hover {
  box-shadow: var(--shadow-hover);
}

.about-title {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0 0 var(--spacing) 0;
}

.about-content {
  display: flex;
  flex-direction: column;
  gap: var(--spacing);
}

.intro {
  font-size: 1rem;
  color: var(--dark-gray);
  margin: 0;
}

.info-grid {
  display: grid;
  gap: var(--spacing-sm);
}

.info-item {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
  align-items: center;
}

.info-label {
  font-weight: 600;
  color: var(--dark-gray);
  min-width: 80px;
}

.info-link {
  color: var(--main);
  word-break: break-all;
}

.info-link:hover {
  text-decoration: underline;
}

.info-value {
  color: var(--mid-gray);
}

.social-links {
  display: flex;
  gap: var(--spacing-sm);
}

.social-link {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  padding: 0.5rem 1rem;
  background: var(--white);
  border: var(--border);
  border-radius: var(--border-radius-sm);
  color: var(--dark-gray);
  font-weight: 500;
  transition: var(--transition-fast);
}

.social-link:hover {
  background: var(--main);
  color: #fff;
  border-color: var(--main);
}

.social-icon {
  width: 1.25rem;
  height: 1.25rem;
}

@media (max-width: 768px) {
  .about-card {
    padding: var(--spacing);
  }
}
</style>
