import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	SPRING_API_BASE_URL: {
		description: 'Base URL for the Spring Boot REST API',
		schema: (value) => value?.trim() || 'http://localhost:8080'
	},
	ADMIN_CONTACT_EMAIL: {
		description: 'Administrator contact email for forgotten password inquiries',
		schema: (value) => value?.trim() || 'admin@k3familytree.example.com'
	},
	FOOTER_COPYRIGHT: {
		description: 'Copyright text displayed in the application footer',
		schema: (value) => value?.trim() || '© 2026 K3 Family Tree App. All rights reserved.'
	},
	FOOTER_CONTACT_INFO: {
		description: 'Contact information text displayed in the application footer',
		schema: (value) => value?.trim() || 'For support, please contact the administrator.'
	},
	FOOTER_CONTACT_EMAIL: {
		description: 'Contact email address displayed in the application footer',
		schema: (value) => value?.trim() || 'admin@k3familytree.example.com'
	},
	PERSON_ID_SECRET: {
		description:
			'Private server-side secret key used to encrypt and authenticate person detail URL tokens',
		schema: (value) => value?.trim() || ''
	}
});
