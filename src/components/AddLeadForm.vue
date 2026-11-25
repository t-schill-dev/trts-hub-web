<script setup lang="ts">
import { reactive, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';

const emit = defineEmits<{ saved: []; cancel: [] }>();
const f = reactive({ organizationName: '', contactName: '', email: '', title: '', source: '', origin: '' as '' | 'inbound' | 'outbound', need: '', followUpOn: '', nextStep: '' });
const busy = ref(false);
const problem = ref('');

async function save() {
  busy.value = true;
  problem.value = '';
  try {
    await adminApi.crmAddLead({
      organizationName: f.organizationName,
      contactName: f.contactName,
      email: f.email || undefined,
      title: f.title,
      source: f.source,
      origin: f.origin || null,
      need: f.need,
      nextStep: f.nextStep,
      followUpOn: f.followUpOn || null,
    });
    emit('saved');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not save the lead. Please try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <form class="card" style="margin-bottom:24px" @submit.prevent="save">
    <h2 style="margin-top:0">Add lead</h2>
    <div class="two-col">
      <div><label for="al-org">Organization</label><input id="al-org" v-model="f.organizationName" required maxlength="200" /></div>
      <div><label for="al-contact">Main contact</label><input id="al-contact" v-model="f.contactName" required maxlength="200" /></div>
      <div><label for="al-email">Email (optional)</label><input id="al-email" v-model="f.email" type="email" autocomplete="off" /></div>
      <div><label for="al-title">Their role (optional)</label><input id="al-title" v-model="f.title" maxlength="200" /></div>
      <div>
        <label for="al-source">Source</label>
        <select id="al-source" v-model="f.source">
          <option value="">Not sure</option>
          <option>Website form</option><option>Cal.com</option><option>Referral</option>
          <option>LinkedIn</option><option>Event</option><option>Newsletter</option>
        </select>
      </div>
      <fieldset class="choice-group">
        <legend>Who reached out first?</legend>
        <label><input v-model="f.origin" type="radio" name="al-origin" value="inbound" required /> They did (inbound)</label>
        <label><input v-model="f.origin" type="radio" name="al-origin" value="outbound" /> I did (outbound)</label>
      </fieldset>
      <div><label for="al-follow">Follow up on (optional)</label><input id="al-follow" v-model="f.followUpOn" type="date" /></div>
    </div>
    <label for="al-need">What they need (optional)</label>
    <input id="al-need" v-model="f.need" maxlength="1000" />
    <label for="al-next">Next step (optional)</label>
    <input id="al-next" v-model="f.nextStep" maxlength="300" />
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <div class="row-actions">
      <button type="submit" :disabled="busy">{{ busy ? 'Saving…' : 'Save lead' }}</button>
      <button type="button" class="secondary" @click="emit('cancel')">Cancel</button>
    </div>
  </form>
</template>
