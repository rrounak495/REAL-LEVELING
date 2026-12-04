import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Account Deletion | REAL LEVELING',
  description: 'Request account deletion for REAL LEVELING.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function DeleteAccountPage() {
  return (
    <div className="space-y-8">
      <div className="border-b border-gray-800 pb-8 mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">Account Deletion Request</h1>
        <p className="text-gray-400">Understand how to securely delete your REAL LEVELING account and associated data.</p>
      </div>

      <div className="space-y-6 text-gray-300 leading-relaxed">
        <section className="bg-gray-900/50 p-6 rounded-xl border border-gray-800">
          <h2 className="text-xl font-bold text-white mb-4">How to Request Deletion</h2>
          <p className="mb-4">
            To protect your account from unauthorized deletion, we require identity verification. 
            Currently, you can delete your account instantly from within the REAL LEVELING mobile app by navigating to 
            <strong> Profile &gt; Settings &gt; Danger Zone &gt; Delete Account</strong>.
          </p>
          <p>
            If you cannot access the app, you may request manual deletion by emailing our support team at 
            <a href="mailto:reallevling@gmail.com" className="text-blue-400 hover:underline ml-1">reallevling@gmail.com</a>. 
            You must send the email from the address associated with your REAL LEVELING account.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white mb-4">What Data is Deleted?</h2>
          <ul className="list-disc list-inside space-y-2 text-gray-400">
            <li>Your authentication records (Email, Password hash).</li>
            <li>Your public profile (Username, Avatar).</li>
            <li>All RPG progression data (Level, XP, Stats).</li>
            <li>Your inventory, equipment, and rewards.</li>
            <li>Your push notification tokens and preferences.</li>
            <li>Your uploaded media assets (custom profile avatars and cloud-stored media).</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white mb-4">What Data is Retained?</h2>
          <ul className="list-disc list-inside space-y-2 text-gray-400">
            <li>
              <strong>Support Tickets:</strong> Any support tickets or messages you submitted will be completely anonymized
              (your personal identifier is removed), but the content is retained for operational history.
            </li>
            <li>
              <strong>Legal Consents:</strong>
              Records indicating that your account accepted our Terms & Conditions and Privacy Policy
              are preserved as a historical log for legal defense and compliance purposes.
            </li>
          </ul>
        </section>

        <section className="mt-12 pt-8 border-t border-gray-800">
          <p className="text-sm text-gray-500 text-center">
            If you have any questions about our data retention practices, please contact us at reallevling@gmail.com.
          </p>
        </section>
      </div>
    </div>
  );
}
