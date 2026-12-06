<script setup lang="ts">
import PortalIcon from '../components/PortalIcon.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
import { ref } from 'vue';
import { timeline, comments, stages, OWNER } from './sample';
import { usePreview } from './usePreview';
const preview = usePreview();
const current = 'Call booked';
const draft = ref('');
const shown = ref([...comments]);
function send() {
  if (!draft.value.trim()) return;
  shown.value.push({ who: preview.readOnly ? 'Assistant' : OWNER, when: 'just now', text: draft.value.trim() });
  draft.value = '';
}
</script>

<template>
  <div class="record">
    <p class="back"><router-link :to="{ name: 'preview-contacts' }"><PortalIcon name="arrowLeft" />Back to contacts</router-link></p>
    <div class="page-head">
      <div>
        <h1>Youth camp nonprofit (sample)</h1>
        <div class="stage-flow">
          <span class="tag tag-lead">Lead</span> → <span class="tag tag-client">Client (after invite)</span> → <span class="tag tag-past-client">Past client</span>
        </div>
      </div>
      <div v-if="!preview.readOnly" class="head-actions">
        <BaseButton type="button" variant="secondary" icon="plus">Add note</BaseButton>
        <BaseButton type="button" icon="mail">Invite to portal</BaseButton>
      </div>
    </div>

    <section class="card">
      <h2>Stage</h2>
      <ol class="stage-steps">
        <li v-for="s in stages" :key="s" :aria-current="s === current ? 'step' : undefined">{{ s }}</li>
      </ol>
      <p v-if="preview.readOnly" class="hint">No stage menu, Add note or Invite button. Those show only for the owner.</p>
    </section>

    <section class="card">
      <h2>People</h2>
      <div class="two-col">
        <div><h3>Jordan P.</h3><p class="row-sub">Program director · main contact</p><p class="row-sub">[email]</p></div>
        <div><h3>Lee W.</h3><p class="row-sub">Training coordinator</p></div>
      </div>
      <p class="hint">After the invite, these people get portal access. The owner chooses the approver.</p>
    </section>

    <section class="card">
      <h2>Deal</h2>
      <dl class="facts-list two-col">
        <div><dt>Need</dt><dd>Staff onboarding course, trauma-responsive</dd></div>
        <div><dt>Estimate</dt><dd>[amount, entered by the owner]</dd></div>
        <div><dt>Source</dt><dd>Cal.com booking</dd></div>
        <div><dt>Next step</dt><dd>Intro call today, 2:00 pm</dd></div>
        <div><dt>Follow up</dt><dd>Thu 26 Nov</dd></div>
      </dl>
    </section>

    <section class="card">
      <h2>Timeline</h2>
      <ul class="tl">
        <li v-for="t in timeline" :key="t.title"><strong>{{ t.title }}</strong><div class="row-sub">{{ t.meta }}</div></li>
      </ul>
    </section>

    <section class="card">
      <h2>Team comments</h2>
      <p class="hint">Only the owner and the assistant see these. The one place the assistant can write on a record.</p>
      <div v-for="(c, i) in shown" :key="i" class="comment">
        <strong>{{ c.who }}</strong> <span class="row-sub">· {{ c.when }}</span>
        <p style="margin:.25rem 0 0">{{ c.text }}</p>
      </div>
      <label for="cm">Write a comment</label>
      <BaseTextarea id="cm" v-model="draft" rows="2"></BaseTextarea>
      <BaseButton type="button" @click="send" icon="send">Send</BaseButton>
      <p class="hint">Preview only: comments are not saved.</p>
    </section>
  </div>
</template>
