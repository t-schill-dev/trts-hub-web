<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
import { ref } from 'vue';
import { messages, OWNER } from './sample';
import { usePreview } from './usePreview';
const preview = usePreview();
const draft = ref('');
const shown = ref([...messages]);
function send() {
  if (!draft.value.trim()) return;
  shown.value.push({ who: preview.readOnly ? 'Assistant' : OWNER, when: 'just now', text: draft.value.trim(), link: '' });
  draft.value = '';
}
</script>

<template>
  <h1>Team messages</h1>
  <p class="lead-line">Only the owner and the assistant can see this. Clients have their own project messages in the portal.</p>
  <div class="chat-grid">
    <section class="panel" aria-labelledby="threads">
      <h2 id="threads">Messages</h2>
      <ul class="row-list">
        <li><span class="row-main"><strong>Team chat</strong><span class="row-sub">{{ OWNER }}, Assistant</span></span><span class="tag tag-today">2</span></li>
      </ul>
      <h3>Comments on records</h3>
      <ul class="row-list">
        <li><span class="row-main"><router-link :to="{ name: 'preview-contact' }">Youth camp nonprofit</router-link><span class="row-sub">Thanks. I'll ask about counselor…</span></span></li>
        <li><span class="row-main"><strong>County health department</strong><span class="row-sub">Budget year starts in July</span></span></li>
        <li><span class="row-main"><strong>Behavioral health clinic</strong><span class="row-sub">Module 2 feedback came in</span></span></li>
      </ul>
    </section>
    <section class="panel" aria-labelledby="chat">
      <h2 id="chat">Team chat</h2>
      <div v-for="(m, i) in shown" :key="i" class="chat-line">
        <span class="chat-av" :class="{ assistant: m.who === 'Assistant' }" aria-hidden="true">{{ m.who.charAt(0) }}</span>
        <div>
          <strong>{{ m.who }}</strong> <span class="row-sub">· {{ m.when }}</span>
          <p style="margin:.15rem 0">{{ m.text }}</p>
          <p v-if="m.link" class="row-sub">Linked record: <router-link :to="{ name: 'preview-contact' }">{{ m.link }}</router-link></p>
        </div>
      </div>
      <div class="chat-form">
        <div><label for="msg">Message the team</label><BaseInput id="msg" v-model="draft" /></div>
        <BaseButton type="button" @click="send" icon="send">Send</BaseButton>
      </div>
      <p class="hint">Unread for 10 minutes? An email alert goes out. Preview only: nothing is sent.</p>
    </section>
  </div>
</template>
