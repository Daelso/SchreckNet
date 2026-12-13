<template>
  <q-page class="account-page">
    <div class="account-page__inner">
      <h1 class="account-page__title">Your Account</h1>

      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="secondary" size="3em" aria-label="Loading" />
      </div>
      <LoginRequired v-else-if="loggedOut" :message="loggedOutMessage" />
      <LoadError v-else-if="loadError" :message="loadError" @retry="loadUser" />
      <div v-else-if="deleted" role="status" class="account-deleted">
        <q-icon name="check_circle" size="28px" color="positive" />
        <span>Your account and data have been deleted. Taking you home…</span>
      </div>

      <template v-else>
        <div class="account-who">
          <q-icon
            name="account_circle"
            size="40px"
            color="secondary"
            aria-hidden="true"
          />
          <div class="account-who__text">
            <div class="account-who__name">{{ user.username }}</div>
            <div class="account-who__email">{{ user.email }}</div>
          </div>
        </div>

        <section class="account-section" aria-labelledby="account-data-title">
          <h2 id="account-data-title" class="account-section__title">
            Your data
          </h2>
          <p>
            We store your username, email address, a hashed copy of your
            password and the date you signed up, plus every character you
            create, your favorites, your character folders and any Game Finder
            listings you post.
          </p>
          <p>You can download all of it as a JSON file at any time.</p>
          <q-btn
            unelevated
            no-caps
            color="secondary"
            icon="download"
            label="Download my data"
            :loading="exporting"
            @click="exportData"
          />
        </section>

        <section
          class="account-section account-section--danger"
          aria-labelledby="account-delete-title"
        >
          <h2 id="account-delete-title" class="account-section__title">
            <q-icon name="warning" color="negative" aria-hidden="true" />
            Delete account
          </h2>
          <p>This permanently deletes, straight away:</p>
          <ul class="account-section__list">
            <li>your account: username, email address and password</li>
            <li>every Vampire, Werewolf and Hunter character you made</li>
            <li>your favorites and character folders</li>
            <li>your Game Finder listings</li>
          </ul>
          <p>
            Other players' favorites and folders lose your characters too.
            <strong>This can't be undone.</strong> We'll email you to confirm.
            Want a copy first? Download your data above.
          </p>

          <q-form class="account-delete-form" @submit.prevent="deleteAccount">
            <q-input
              ref="passwordInput"
              v-model="password"
              dark
              filled
              type="password"
              label="Your password"
              autocomplete="current-password"
              class="account-delete-form__field"
            />
            <q-input
              v-model="confirmText"
              dark
              filled
              label="Type DELETE to confirm"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false"
              :hint="confirmHint"
              class="account-delete-form__field"
            />
            <div
              v-if="deleteError"
              role="alert"
              class="account-delete-form__error"
            >
              {{ deleteError }}
            </div>
            <q-btn
              type="submit"
              unelevated
              no-caps
              color="negative"
              icon="delete_forever"
              label="Delete my account"
              class="account-delete-form__submit"
              :disable="!canDelete"
              :loading="deleting"
            />
          </q-form>
        </section>

        <p class="account-page__rights">
          Under the GDPR you have the right to access, correct, export and erase
          your personal data. See our
          <router-link to="/privacy">privacy policy</router-link> for details,
          or <router-link to="/contact">contact us</router-link> with any
          request.
        </p>
      </template>
    </div>
  </q-page>
</template>

<script>
import { defineComponent } from "vue";
import download from "downloadjs";
import {
  apiErrorMessage,
  apiStatus,
  isSessionError,
  notifyApiError,
} from "src/lib/apiErrors";
import LoadError from "components/common/LoadError.vue";
import LoginRequired from "components/common/LoginRequired.vue";

export default defineComponent({
  name: "AccountPage",
  components: { LoadError, LoginRequired },

  data() {
    return {
      user: null,
      loading: true,
      loggedOut: false,
      loggedOutMessage: "Log in to manage your account and data.",
      loadError: "",
      exporting: false,
      password: "",
      confirmText: "",
      deleting: false,
      deleteError: "",
      deleted: false,
    };
  },

  computed: {
    canDelete() {
      return this.password.length > 0 && this.confirmText.trim() === "DELETE";
    },
    // Phone keyboards often capitalise the first letter ("Delete").
    confirmHint() {
      // Only once it's clearly wrong: lowercase letters (phone keyboards
      // capitalise just the first one) or a full-length mismatch.
      const text = this.confirmText.trim();
      const wrong =
        text !== text.toUpperCase() ||
        (text.length >= "DELETE".length && text !== "DELETE");
      return text && wrong ? "Type DELETE in capital letters" : undefined;
    },
  },

  async mounted() {
    await this.loadUser();
  },

  methods: {
    async loadUser() {
      this.loading = true;
      this.loadError = "";
      try {
        const resp = await this.$api.get("/user/currentUser");
        this.user = resp.data;
      } catch (err) {
        if (isSessionError(err)) this.loggedOut = true;
        else this.loadError = apiErrorMessage(err);
      } finally {
        this.loading = false;
      }
    },

    async exportData() {
      this.exporting = true;
      try {
        const resp = await this.$api.get("/user/me/export", {
          responseType: "blob",
        });
        download(resp.data, "schrecknet-data.json", "application/json");
      } catch (err) {
        // With responseType "blob" the server's error text isn't readable
        // here, so a 403 would be treated as a session error.
        if (isSessionError(err)) this.loggedOut = true;
        else notifyApiError(this.$q, err);
      } finally {
        this.exporting = false;
      }
    },

    async deleteAccount() {
      if (!this.canDelete || this.deleting) return;
      this.deleting = true;
      this.deleteError = "";
      try {
        await this.$api.post("/user/me/delete", {
          password: this.password,
          confirm: this.confirmText.trim(),
        });
        this.deleted = true;
        this.$q.notify({
          color: "positive",
          icon: "check",
          message: "Your account and data have been deleted.",
        });
        // Full reload: the header and profile drawer cache the user.
        setTimeout(() => window.location.replace(window.location.origin), 1200);
      } catch (err) {
        const status = apiStatus(err);
        if (isSessionError(err)) {
          this.loggedOutMessage =
            "Your session expired before anything was deleted. Log in and try again.";
          this.loggedOut = true;
        } else if (status === 500) {
          // The server rolls the whole delete back on a 500.
          this.deleteError =
            "We couldn't delete your account, and nothing was removed. Try again in a moment.";
        } else if (status === undefined || status > 500) {
          // No response, or a proxy error (e.g. a router timeout) while the
          // delete may still have finished.
          this.deleteError =
            "We couldn't confirm whether your account was deleted. Reload this page to check.";
        } else {
          this.deleteError = apiErrorMessage(err);
        }
        this.deleting = false;
        if (status === 403 && !this.loggedOut) {
          this.password = "";
          // The submit button disables once the password is cleared.
          this.$nextTick(() => this.$refs.passwordInput?.focus());
        }
      }
    },
  },
});
</script>

<style scoped>
.account-page {
  padding: 24px 16px 48px;
}
.account-page__inner {
  max-width: 640px;
  margin: 0 auto;
  line-height: 1.6;
}
/* Line the shared login/error box up with the column instead of centring it. */
.account-page__inner :deep(.load-state) {
  width: 100%;
  max-width: none;
  margin: 0;
}
.account-page__title {
  font-family: TMUnicorn, serif;
  font-size: 2.6rem;
  line-height: 1.1;
  text-shadow: 3px 2px 3px black;
  margin: 8px 0 20px;
}

.account-who {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
  min-width: 0;
}
.account-who__text {
  min-width: 0;
}
.account-who__name {
  color: #ffffff;
  font-size: 1.15rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.account-who__email {
  color: #a5a7ab;
  overflow-wrap: anywhere;
}

.account-section {
  background-color: #222831;
  color: #e4e1dc;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  padding: 20px;
  margin-bottom: 24px;
}
.account-section p {
  margin: 0 0 12px;
}
.account-section__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.3rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--q-secondary);
  margin: 0 0 12px;
}
.account-section__list {
  margin: 0 0 12px;
  padding-left: 1.25em;
}

.account-section--danger {
  background-color: #2a181b;
  border-color: rgba(193, 0, 21, 0.55);
  border-left: 5px solid var(--q-negative);
}

.account-delete-form {
  display: grid;
  gap: 12px;
  margin-top: 20px;
}
.account-delete-form__error {
  color: #ff8a8a;
  border-left: 3px solid var(--q-negative);
  padding: 4px 0 4px 10px;
}
.account-delete-form__submit {
  justify-self: start;
}
@media (max-width: 599px) {
  .account-delete-form__submit {
    justify-self: stretch;
  }
}

.account-deleted {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px;
  background-color: #222831;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  color: #e4e1dc;
}

.account-page__rights {
  font-size: 0.9rem;
  color: #b8babe;
}
.account-page__rights a {
  color: #ff6b6b;
}
</style>
