// review — review DTOs and create-input shape

export interface ReviewDTO {
  uuid: string;
  courtUuid: string;
  courtName: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CreateReviewRecordInput {
  courtId: number;
  userId: string;
  rating: number;
  comment: string;
}
