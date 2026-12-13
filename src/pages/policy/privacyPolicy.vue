<template>
  <q-page class="flex flex-center">
    <div class="q-pa-md" style="max-width: 480px">
      <q-list bordered class="rounded-borders">
        <q-expansion-item
          expand-separator
          icon="perm_identity"
          label="Intro / Collection of personal information"
          caption="Legalese"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              We collect personal information when you create an account and
              when you use the site. The site is free to use without an account;
              saving characters and some other features need one. The personal
              information we hold is your username, your email address, a hashed
              copy of your password, the date you signed up, the characters,
              favorites, folders and Game Finder listings you create, and your
              IP address (see below). We are the data controller for this
              information; contact us through the
              <router-link to="/contact">contact page</router-link>.
            </q-card-section>
          </q-card>
        </q-expansion-item>

        <q-expansion-item
          expand-separator
          icon="monitor"
          label="Information collected automatically"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              When you use the site, our servers and the services listed under
              "Information transfer and storage" see your IP address and the
              pages you request. IP addresses count as personal data under the
              GDPR. We use them to run and protect the site, for example to
              rate-limit login attempts, and we don't store them in our
              database. Our advertising partner may also use them; see
              "Advertisement".
            </q-card-section>
          </q-card>
        </q-expansion-item>

        <q-expansion-item
          expand-separator
          icon="note_add"
          label="Your data and your rights (GDPR)"
          caption="Download or delete your data at any time"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              If you are in the EEA or the UK, the GDPR gives you these rights
              over your personal data, and we offer them to every user:
              <ul>
                <li>
                  <strong>Access and portability:</strong> download everything
                  stored in your account as a JSON file from your
                  <router-link to="/account">Account &amp; Data</router-link>
                  page.
                </li>
                <li>
                  <strong>Erasure:</strong> delete your account from the same
                  page. Deletion is immediate and permanent. It removes your
                  account, every character you made, your favorites, your
                  character folders and your Game Finder listings, and we email
                  you to confirm. Our database host keeps daily backups that
                  roll over within 4 days; we never restore deleted data from
                  them. Emails we have exchanged with you (for example
                  activation emails or contact-form messages) stay in our
                  mailbox; ask us through the contact page to delete them.
                </li>
                <li>
                  <strong>Rectification:</strong> edit your characters at any
                  time, reset your password from the login page, or ask us to
                  correct anything else.
                </li>
                <li>
                  <strong>Objection and restriction:</strong> ask us to stop or
                  limit how we use your data.
                </li>
              </ul>
              You can also make any of these requests through the
              <router-link to="/contact">contact page</router-link>. We will
              answer within one month. If you aren't happy with our answer, you
              can complain to your local data protection authority.
            </q-card-section>
          </q-card>
        </q-expansion-item>

        <q-expansion-item
          expand-separator
          icon="query_stats"
          label="Use and processing of collected information"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              All information collected is used to better improve and curate a
              personalized user experience. We require email addresses to verify
              ownership of an account, provide login authentication and provide
              password reset functions. We may use various account information
              for statistical analysis, review or comparison. Account creation
              exists purely as a means to associate data to a user.
            </q-card-section>
          </q-card>
        </q-expansion-item>

        <q-expansion-item
          expand-separator
          icon="folder_open"
          label="Information transfer and storage"
          caption="Our servers are run through heroku"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              Depending on your location, data transfers may involve
              transferring and storing your information in a country other than
              your own. You are entitled to learn about the legal basis of
              information transfers to a country outside the European Union or
              to any international organization governed by public international
              law or set up by two or more countries, such as the UN, and about
              the security measures taken by us to safeguard your information.
              If any such transfer takes place, you can find out more by
              inquiring with us using the information provided in the contact
              section.
              <br />
              <br />
              We use these services to run the site: Heroku (hosting, United
              States), JawsDB (our database, hosted on Amazon Web Services),
              Cloudflare (network security, performance and web analytics),
              Google Gmail (account emails such as activation, password reset
              and deletion confirmations, and messages sent through our contact
              form) and Google AdSense (advertising). Character portraits are
              loaded from the image host each player chose (for example Imgur,
              Discord, Tenor or Unsplash), so those hosts see your IP address
              when you view a character sheet.
            </q-card-section>
          </q-card>
        </q-expansion-item>
        <q-expansion-item
          expand-separator
          icon="child_care"
          label="Privacy of children"
          caption="Users under the age of 13 require parental approval"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              We do not knowingly collect any Personal Information from children
              under the age of 13. If you are under the age of 13, please do not
              submit any Personal Information through our Website or Service. We
              encourage parents and legal guardians to monitor their children's
              Internet usage and to help enforce this Policy by instructing
              their children never to provide Personal Information through our
              Website or Service without their permission. If you have reason to
              believe that a child under the age of 13 has provided Personal
              Information to us through our Website or Service, please contact
              us.
            </q-card-section>
          </q-card>
        </q-expansion-item>

        <q-expansion-item
          expand-separator
          icon="drafts"
          label="Newsletter"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              In the future we may offer electronic newsletters to which you may
              voluntarily subscribe at any time. You may choose to stop
              receiving our newsletter or marketing emails by following the
              unsubscribe instructions included in these emails or by contacting
              us. However, you will continue to receive essential transactional
              emails.
            </q-card-section>
          </q-card>
        </q-expansion-item>
        <q-expansion-item expand-separator icon="cookie" label="Cookies" dark>
          <q-card>
            <q-card-section class="backgroundDefault">
              A cookie is a text file containing information which is downloaded
              to your computer or mobile device when you visit a website.
              Cookies are useful because they allow websites to recognise a
              user's device. Cookies are then sent back to the originating
              website on each subsequent visit, or to another website that
              recognises that cookie. You can find more information about
              cookies at: www.allaboutcookies.org.
              <br />
              <br />
              We use cookies to keep you logged in and to protect your account.
              These are required for the site to work. Our advertising partner,
              Google AdSense, also sets its own cookies; see "Advertisement".
            </q-card-section>
          </q-card>
        </q-expansion-item>
        <q-expansion-item
          expand-separator
          icon="featured_video"
          label="Advertisement"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              We show ads served by Google AdSense. To show and measure ads,
              Google receives your IP address and browser information and may
              set cookies on your device. We don't give Google or any other
              advertiser your account details, email address or characters. You
              can control personalised ads at
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noopener"
                >adssettings.google.com</a
              >, and read how Google uses data at
              <a
                href="https://policies.google.com/technologies/partner-sites"
                target="_blank"
                rel="noopener"
                >policies.google.com/technologies/partner-sites</a
              >.
            </q-card-section>
          </q-card>
        </q-expansion-item>
        <q-expansion-item
          expand-separator
          icon="link"
          label="Links to other sites"
          caption="We do not take responsibility for the actions, policies or result of visiting outside websites"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              Our Website contains links to other websites that are not owned or
              controlled by us. Please be aware that we are not responsible for
              the privacy practices of such other websites or third-parties. We
              encourage you to be aware when you leave our Website and to read
              the privacy statements of each and every website that may collect
              Personal Information.
            </q-card-section>
          </q-card>
        </q-expansion-item>
        <q-expansion-item
          expand-separator
          icon="https"
          label="Data Security"
          caption="Great care has been taken to protect your data"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              We strive to secure your data behind multiple layers of security
              and authentication that is free from unauthorized access, use or
              disclosure. However, no data transmission over the Internet or
              wireless network can be guaranteed. Therefore, while we strive to
              protect your Personal Information, you acknowledge that (i) there
              are security and privacy limitations of the Internet which are
              beyond our control; (ii) the security, integrity, and privacy of
              any and all information and data exchanged between you and our
              Website cannot be guaranteed; and (iii) any such information and
              data may be viewed or tampered with in transit by a third-party,
              despite best efforts.
              <br />
              <br />
              Passwords are stored only as bcrypt hashes, never in plain text.
            </q-card-section>
          </q-card>
        </q-expansion-item>
        <q-expansion-item
          expand-separator
          icon="key"
          label="Data breach"
          caption="How we handle a breach"
          dark
        >
          <q-card>
            <q-card-section class="backgroundDefault">
              If a breach puts your personal data at risk, we will report it to
              the relevant data protection authority within 72 hours of finding
              out, as the GDPR requires. If the risk to you is high, we will
              also email every affected user without delay and post a notice on
              the front page. We will cooperate with law enforcement and any
              investigation.
            </q-card-section>
          </q-card>
        </q-expansion-item>
      </q-list>
    </div>
  </q-page>
</template>

<style>
.backgroundDefault {
  background-color: #171a1e;
}
</style>

<style scoped>
/* Links sit in red body text; underline them so they read as links. */
a {
  color: #ff6b6b;
  text-decoration: underline;
}
</style>

<script>
import { defineComponent } from "vue";

export default defineComponent({
  name: "privacy-policy",
});
</script>
