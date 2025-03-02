import {Component, OnDestroy, OnInit} from '@angular/core';
import {FormGroup, FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {Observable, Subscription} from 'rxjs';
import * as ContactActions from '../../pages/contact-page/store/actions/contact.actions';
import {selectContactError, selectContactLoading, selectContactSuccess} from "./store/selectors/contact.selector";
import Swal from "sweetalert2";

@Component({
    selector: 'app-contact-page',
    templateUrl: './contact.component.html',
    styleUrls: ['./contact.component.scss']
})
export class ContactComponent implements OnInit, OnDestroy {
    contactForm!: FormGroup;
    loading$: Observable<boolean>;
    error$: Observable<string | null>;
    success$: Observable<boolean>;
    private loadingSubscription: Subscription;

    // Google Maps integration defaults
    mapCenter: google.maps.LatLngLiteral = {lat: 40.73061, lng: -73.935242}; // Default center
    mapZoom: number = 12;
    markerPosition?: google.maps.LatLngLiteral;

    // local state variables
    loading: boolean = false;
    error: string | null = null;
    success: boolean = false;

    constructor(private fb: FormBuilder, private store: Store) {
    }

    ngOnInit(): void {
        this.contactForm = this.fb.group({
            firstName: ['', [
                Validators.required,
                Validators.minLength(2),
                Validators.maxLength(50)
            ]],
            lastName: ['', [
                Validators.required,
                Validators.minLength(2),
                Validators.maxLength(50)
            ]],
            officeName: ['', [
                Validators.required,
                Validators.minLength(2),
                Validators.maxLength(100)
            ]],
            email: ['', [
                Validators.required,
                Validators.email
            ]],
            phone: ['', [
                Validators.required,
                Validators.pattern('^[0-9]{10,15}$')
            ]],
            address: ['', Validators.required],
            additionalInfo: ['']
        });

        this.loading$ = this.store.select(selectContactLoading);
        this.error$ = this.store.select(selectContactError);
        this.success$ = this.store.select(selectContactSuccess);

        this.loading$.subscribe(loading => this.loading = loading);
        this.error$.subscribe(error => this.error = error);
        this.success$.subscribe(success => this.success = success);

        this.loadingSubscription = this.store.select(selectContactLoading).subscribe(loading => {
            if (loading) {
                Swal.fire({
                    title: 'Loading...',
                    allowOutsideClick: false,
                    didOpen: () => {
                        Swal.showLoading();
                    }
                });
            } else {
                Swal.close();
            }
        });
    }

    // Called when the user clicks on the map
    onMapClick(event: google.maps.MapMouseEvent) {
        if (event.latLng) {
            this.markerPosition = event.latLng.toJSON();

            const geocoder = new google.maps.Geocoder();
            geocoder.geocode({location: event.latLng}, (results, status) => {
                if (status === google.maps.GeocoderStatus.OK) {
                    if (results[0]) {
                        // Update the address field with the formatted address from the first result
                        this.contactForm.patchValue({address: results[0].formatted_address});
                    } else {
                        console.error('No results found');
                    }
                } else {
                    console.error('Geocoder failed due to: ' + status);
                }
            });
        }
    }

    onSubmit() {
        if (this.contactForm.valid) {
            this.store.dispatch(ContactActions.submitContact({contact: this.contactForm.value}));
        } else {
            this.contactForm.markAllAsTouched();
        }
    }

    ngOnDestroy(): void {
        if (this.loadingSubscription) {
            this.loadingSubscription.unsubscribe();
        }
    }

    get firstName() { return this.contactForm.get('firstName'); }
    get lastName() { return this.contactForm.get('lastName'); }
    get officeName() { return this.contactForm.get('officeName'); }
    get email() { return this.contactForm.get('email'); }
    get phone() { return this.contactForm.get('phone'); }
    get address() { return this.contactForm.get('address'); }
}
