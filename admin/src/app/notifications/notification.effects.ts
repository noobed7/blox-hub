import {inject, Injectable} from "@angular/core";
import {Actions, createEffect, ofType} from "@ngrx/effects";
import {
    addPostFailure,
    addPostSuccess, deletePostFailure,
    deletePostSuccess,
    updatePostFailure,
    updatePostSuccess
} from "../blogs/store/actions/post.actions";
import {tap} from "rxjs/operators";
import {NotificationService} from "./notification.service";
import Swal from "sweetalert2";
import {saveTreeFailure, saveTreeSuccess} from "../tree-pages/store/actions/tree.actions";
import {submitContactFailure, submitContactSuccess} from "../pages/contact-page/store/actions/contact.actions";
import {submitEventFailure, submitEventSuccess} from "../pages/event-page/store/actions/event.actions";
import {
    createComment,
    createCommentFailure,
    createCommentSuccess, createReplyFailure, createReplySuccess
} from "../pages/comments/store/actions/comments.actions";

@Injectable()
export class NotificationEffects {

    private actions$ = inject(Actions);
    private notificationService = inject(NotificationService)

    successAddPostNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(addPostSuccess),
                tap(() => {
                    this.notificationService.showSuccess("Post added successfully");
                })
            ),
        {dispatch: false}
    );

    errorAddPostNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(addPostFailure),
                tap(() => {
                    this.notificationService.showError("Failed to add post");
                })
            ),
        {dispatch: false}
    );

    successUpdatePostNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(updatePostSuccess),
                tap(() => {
                    this.notificationService.showSuccess("Post updated successfully");
                })
            ),
        {dispatch: false}
    );

    errorUpdateNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(updatePostFailure),
                tap(() => {
                    this.notificationService.showError("Failed to update post");
                })
            ),
        {dispatch: false}
    );

    successDeletePostNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(deletePostSuccess),
                tap(() => {
                    Swal.fire({
                        title: "Deleted!",
                        text: "Your post has been deleted.",
                        icon: "success",
                        customClass: {
                            confirmButton: "btn btn-success",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    errorDeletePostNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(deletePostFailure),
                tap(() => {
                    Swal.fire({
                        title: "Error!",
                        text: "Your post could not be deleted.",
                        icon: "error",
                        customClass: {
                            confirmButton: "btn btn-danger",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveTreeFailureNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(saveTreeFailure),
                tap(() => {
                    Swal.fire({
                        title: "Error!",
                        text: "Your changes could not be saved.",
                        icon: "error",
                        customClass: {
                            confirmButton: "btn btn-danger",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveTreeSuccessNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(saveTreeSuccess),
                tap(() => {
                    Swal.fire({
                        title: "Saved!",
                        text: "Your changes have been saved.",
                        icon: "success",
                        customClass: {
                            confirmButton: "btn btn-success",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveContactFailureNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(submitContactFailure),
                tap(() => {
                    Swal.fire({
                        title: "Error!",
                        text: "Something went wrong. Your contact details were not saved.",
                        icon: "error",
                        customClass: {
                            confirmButton: "btn btn-danger",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveContactSuccessNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(submitContactSuccess),
                tap(() => {
                    Swal.fire({
                        title: "Saved!",
                        text: "Your contact information has been successfully saved!",
                        icon: "success",
                        customClass: {
                            confirmButton: "btn btn-success",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveEventFailureNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(submitEventFailure),
                tap(() => {
                    Swal.fire({
                        title: "Error!",
                        text: "Something went wrong. Your event details were not saved.",
                        icon: "error",
                        customClass: {
                            confirmButton: "btn btn-danger",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveEventSuccessNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(submitEventSuccess),
                tap(() => {
                    Swal.fire({
                        title: "Saved!",
                        text: "Your event information has been successfully saved!",
                        icon: "success",
                        customClass: {
                            confirmButton: "btn btn-success",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveReplyFailureNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(createReplyFailure),
                tap(() => {
                    Swal.fire({
                        title: "Error!",
                        text: "Something went wrong. Your reply was not saved.",
                        icon: "error",
                        customClass: {
                            confirmButton: "btn btn-danger",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveReplySuccessNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(createReplySuccess),
                tap(() => {
                    Swal.fire({
                        title: "Saved!",
                        text: "Your reply has been successfully saved!",
                        icon: "success",
                        customClass: {
                            confirmButton: "btn btn-success",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveCommentFailureNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(createCommentFailure),
                tap(() => {
                    Swal.fire({
                        title: "Error!",
                        text: "Something went wrong. Your comment was not saved.",
                        icon: "error",
                        customClass: {
                            confirmButton: "btn btn-danger",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );

    saveCommentSuccessNotificationEffect$ = createEffect(() =>
            this.actions$.pipe(
                ofType(createCommentSuccess),
                tap(() => {
                    Swal.fire({
                        title: "Saved!",
                        text: "Your comment has been successfully saved!",
                        icon: "success",
                        customClass: {
                            confirmButton: "btn btn-success",
                        },
                        buttonsStyling: false,
                    });
                })
            ),
        {dispatch: false}
    );
}