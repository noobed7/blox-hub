import {AfterViewInit, Component, OnDestroy, OnInit, signal, TemplateRef} from '@angular/core';
import {FormBuilder, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Post} from 'app/models/post.model';
import {Observable, Subscription} from 'rxjs';
import {trigger, state, style, transition, animate} from '@angular/animations';
import {addPost, deletePost, loadPostsSuccess, updatePost} from './store/actions/post.actions';
import {selectAllPosts, selectLoading} from './store/selectors/post.selectors';
import {NgbModal} from '@ng-bootstrap/ng-bootstrap';
import {PostModalComponent} from './post-model/post-model.component';
import Swal from 'sweetalert2';
import {EditorComponent} from "./editor/editor.component";
import {NotificationService} from "../notifications/notification.service";

@Component({
    selector: "blog-cmp",
    templateUrl: "./blogs.component.html",
    animations: [
        trigger("formAnimation", [
            state(
                "void",
                style({
                    opacity: 0,
                    transform: "translateY(-20px)", // Move up slightly when hidden
                })
            ),
            transition(":enter", [
                animate(
                    "300ms ease-in",
                    style({
                        opacity: 1,
                        transform: "translateY(0)", // Move back to original position
                    })
                ),
            ]),
            transition(":leave", [
                animate(
                    "300ms ease-out",
                    style({
                        opacity: 0,
                        transform: "translateY(-20px)", // Move up slightly when hidden
                    })
                ),
            ]),
        ]),
    ],
})
export class BlogsComponent implements OnInit, OnDestroy, AfterViewInit {
    postContent = signal<string>("");
    postForm: FormGroup;
    posts$: Observable<Post[]>;
    showForm = signal<boolean>(false); // Property to track form visibility
    selectedPost: Post;
    toast: { template: TemplateRef<any>; classname: string; delay: number };
    loading$: Observable<boolean>;
    private loadingSubscription: Subscription;

    constructor(
        private fb: FormBuilder,
        private store: Store,
        private modalService: NgbModal,
        public notificationService: NotificationService
    ) {
        this.postForm = this.fb.group({
            id: [""],
            title: [
                "",
                [
                    Validators.required,
                    Validators.minLength(5),
                    Validators.maxLength(100),
                ],
            ],
        });

        this.loading$ = this.store.select(selectLoading);
    }

    ngOnInit(): void {
        this.posts$ = this.store.select(selectAllPosts);
        localStorage.getItem("postState")
            ? this.store.dispatch(
                loadPostsSuccess({
                    posts: JSON.parse(localStorage.getItem("postState")),
                })
            )
            : this.store.dispatch(loadPostsSuccess({posts: []}));
        this.loadingSubscription = this.store.select(selectLoading).subscribe(loading => {
            if (loading) {
                // Show the loading modal using SweetAlert2
                Swal.fire({
                    title: 'Loading...',
                    allowOutsideClick: false,
                    didOpen: () => {
                        Swal.showLoading();
                    }
                });
            } else {
                // Close the modal when loading is false
                Swal.close();
            }
        });
    }

    ngOnDestroy(): void {
        if (this.loadingSubscription) {
            this.loadingSubscription.unsubscribe();
        }
    }

    ngAfterViewInit(): void {
        this.store.subscribe(function (data) {
            if (data["post-data"].posts.entities) {
                const entitiesArray = Object.keys(data["post-data"].posts.entities).map(
                    (key) => ({
                        ...data["post-data"].posts.entities[key],
                    })
                );
                localStorage.setItem("postState", JSON.stringify(entitiesArray));
            }
        });
    }

    // Function to submit the post form
    submitPost() {
        if (this.postForm.valid) {
            const postData = {
                id:
                    this.postForm.value.id !== "" && this.postForm.value.id !== null
                        ? this.postForm.value.id
                        : Math.random().toString(36).substring(7),
                title: this.postForm.value.title,
                content: this.postContent(),
            };
            if (this.postForm.value.id !== "" && this.postForm.value.id !== null) {
                this.store.dispatch(
                    updatePost({post: {changes: postData, id: postData.id}})
                );
            } else {
                this.store.dispatch(addPost({post: postData}));
            }
            this.postForm.reset();
            this.showForm.set(false); // Hide the form after submission
        }
    }

    resetForm() {
        this.postContent.set(""); // Clear the post content
        this.showForm.set(!this.showForm());
        this.postForm.reset();
    }

    deletePost(id: string) {
        Swal.fire({
            title: "Are you sure?",
            text: "You won't be able to revert this!",
            icon: "warning",
            showCancelButton: true,
            customClass: {
                confirmButton: "btn btn-success",
                cancelButton: "btn btn-danger",
            },
            confirmButtonText: "Yes, delete it!",
            buttonsStyling: false,
        }).then((result) => {
            if (result.value) {
                this.store.dispatch(deletePost({id: id}));
            }
        });
    }

    editPost(post: Post) {
        this.postForm.patchValue({
            id: post.id,
            title: post.title,
        });
        this.postContent.set(post.content);
        this.showForm.set(true);
    }

    openPostModal(post: Post) {
        const modalRef = this.modalService.open(PostModalComponent, {
            size: "lg", // Large modal
            backdrop: true, // Prevent closing by clicking outside
            keyboard: false, // Disable closing with Escape key
            scrollable: true, // Enable scrollable content
        });

        // Pass data to the modal
        modalRef.componentInstance.title = post.title;
        modalRef.componentInstance.content = post.content;
    }

    onContentChange(content: string) {
        this.postContent.set(content);
    }

    openModelForWriteContent() {
        const postContent = this.modalService.open(EditorComponent, {
            size: "lg", // Large modal
            backdrop: true, // Prevent closing by clicking outside
            keyboard: false, // Disable closing with Escape key
            scrollable: true, // Enable scrollable content
        });
        postContent.componentInstance.content = this.postContent();
        postContent.componentInstance.updatedContent.subscribe(
            (updatedContent: string) => {
                this.postContent.set(updatedContent);
            }
        );
    }
}
