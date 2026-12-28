<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
import { reactive, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';

const emit = defineEmits<{ saved: []; cancel: [] }>();
const f = reactive({ organizationName: '', contactName: '', email: '', title: '', source: '', origin: '' as '' | 'inbound' | 'outbound', need: '', followUpOn: '', nextStep: '', onBoard: false });
const busy = ref(false);
const problem = ref('');
const dupes = ref<{ organizationId: string; name: string; lifecycle: string; reasons: string[] }[]>([]);
const REASON: Record<string, string> = { same_email: 'same email', same_name: 'same name', same_domain: 'same work domain' };

async function save(force = false) {
  busy.value = true;
  problem.value = '';
  dupes.value = [];
  try {
    const r = await adminApi.crmAddLead({
      force: force || undefined,
      organizationName: f.organizationName,
      contactName: f.contactName,
      email: f.email || undefined,
      title: f.title,
      source: f.source,
      origin: f.origin || null,
      need: f.onBoard ? f.need : '',
      nextStep: f.onBoard ? f.nextStep : '',
      followUpOn: f.onBoard ? f.followUpOn || null : null,
      addToPipeline: f.onBoard,
    });
    // created:false means nothing was written because the contact looks like an existing one: ask, do not close.
    if (r.created === false) {
      dupes.value = r.duplicates ?? [];
      if (!dupes.value.length) problem.value = 'The contact was not saved. Please try again.';
      return;
    }
    emit('saved');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not save the contact. Please try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <form class="card" style="margin-bottom:24px" @submit.prevent="save()">
    <h2 style="margin-top:0">Add contact</h2>
    <div class="two-col">
      <div><label for="al-org">Organization</label><BaseInput id="al-org" v-model="f.organizationName" required maxlength="200" /></div>
      <div><label for="al-contact">Main contact</label><BaseInput id="al-contact" v-model="f.contactName" required maxlength="200" /></div>
      <div><label for="al-email">Email (optional)</label><BaseInput id="al-email" v-model="f.email" type="email" autocomplete="off" /></div>
      <div><label for="al-title">Their role (optional)</label><BaseInput id="al-title" v-model="f.title" maxlength="200" /></div>
      <div>
        <label for="al-source">Source</label>
        <BaseSelect id="al-source" v-model="f.source">
          <option value="">Not sure</option>
          <option>Website form</option><option>Cal.com</option><option>Referral</option>
          <option>LinkedIn</option><option>Event</option><option>Newsletter</option>
        </BaseSelect>
      </div>
      <fieldset class="choice-group">
        <legend>Who reached out first?</legend>
        <label><input v-model="f.origin" type="radio" name="al-origin" value="inbound" required /> They did (inbound)</label>
        <label><input v-model="f.origin" type="radio" name="al-origin" value="outbound" /> I did (outbound)</label>
      </fieldset>
    </div>
    <label class="check"><input v-model="f.onBoard" type="checkbox" /> Also put them on the pipeline (New)</label>
    <p class="hint">Left off, the person stays in Contacts only. You can add them to the pipeline later, together with others.</p>
    <template v-if="f.onBoard">
      <div><label for="al-follow">Follow up on (optional)</label><BaseInput id="al-follow" v-model="f.followUpOn" type="date" /></div>
      <label for="al-need">What they need (optional)</label>
      <BaseInput id="al-need" v-model="f.need" maxlength="1000" />
      <label for="al-next">Next step (optional)</label>
      <BaseInput id="al-next" v-model="f.nextStep" maxlength="300" />
    </template>
    <div v-if="dupes.length" class="problem" role="alert">
      <p style="margin-top:0"><strong>Not saved yet.</strong> This looks like someone already in Contacts:</p>
      <ul>
        <li v-for="d in dupes" :key="d.organizationId">
          <router-link :to="{ name: 'organization', params: { id: d.organizationId } }">{{ d.name }}</router-link> ({{ d.reasons.map((x) => REASON[x] ?? x).join(', ') }})
        </li>
      </ul>
      <BaseButton type="button" variant="secondary" :disabled="busy" @click="save(true)">Create anyway</BaseButton>
    </div>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <div class="row-actions">
      <BaseButton type="submit" :disabled="busy" icon="check">{{ busy ? 'Saving…' : 'Save lead' }}</BaseButton>
      <BaseButton type="button" variant="secondary" @click="emit('cancel')" icon="close">Cancel</BaseButton>
    </div>
  </form>
</template>
