import type { SubmitFunction } from '$app/forms';
import type { TranslationKey } from '#lib/i18n/messages.js';
import type { ProjectedChangeRequest } from './+page.server.js';

export type ChangeRequestModalMode = 'closed' | 'detail' | 'approve' | 'reject' | 'cancel';

export class ChangeRequestsState {
	modalMode = $state<ChangeRequestModalMode>('closed');
	submitting = $state(false);
	bannerSuccessKey = $state<TranslationKey | null>(null);
	modalErrorKey = $state<TranslationKey | null>(null);

	selectedRequest = $state<ProjectedChangeRequest | null>(null);
	reviewComment = $state('');

	openDetail = (req: ProjectedChangeRequest): void => {
		this.selectedRequest = req;
		this.modalErrorKey = null;
		this.modalMode = 'detail';
	};

	openApprove = (req: ProjectedChangeRequest): void => {
		this.selectedRequest = req;
		this.reviewComment = '';
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.modalMode = 'approve';
	};

	openReject = (req: ProjectedChangeRequest): void => {
		this.selectedRequest = req;
		this.reviewComment = '';
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.modalMode = 'reject';
	};

	openCancel = (req: ProjectedChangeRequest): void => {
		this.selectedRequest = req;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.modalMode = 'cancel';
	};

	closeModal = (): void => {
		if (this.submitting) return;
		this.modalMode = 'closed';
		this.selectedRequest = null;
		this.reviewComment = '';
		this.modalErrorKey = null;
	};

	dismissBanner = (): void => {
		this.bannerSuccessKey = null;
	};

	handleFormEnhance: SubmitFunction = () => {
		this.submitting = true;
		this.modalErrorKey = null;

		return async ({ result, update }) => {
			this.submitting = false;

			if (result.type === 'success') {
				const data = result.data as { successKey?: TranslationKey } | undefined;
				this.bannerSuccessKey = data?.successKey ?? null;
				this.modalMode = 'closed';
				this.selectedRequest = null;
				this.reviewComment = '';
				await update();
				return;
			}

			if (result.type === 'failure') {
				const data = result.data as { errorKey?: TranslationKey } | undefined;
				this.modalErrorKey = data?.errorKey ?? 'changeRequests.error.approveFailed';
				await update({ reset: false });
				return;
			}

			await update();
		};
	};
}
