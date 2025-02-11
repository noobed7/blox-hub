// tree.effects.spec.ts
import {TestBed} from '@angular/core/testing';
import {provideMockActions} from '@ngrx/effects/testing';
import {Observable, of, throwError} from 'rxjs';
import {TreeEffects} from './tree.effects';
import {TreeService} from '../service/tree.service';
import {TreeNode} from '../models/tree.model';
import {hot, cold} from 'jasmine-marbles';
import {saveTreeFailure, saveTreeRequest, saveTreeSuccess} from "../store/actions/tree.actions";

describe('TreeEffects', () => {
    let actions$: Observable<any>;
    let effects: TreeEffects;
    let treeService: jasmine.SpyObj<TreeService>;

    beforeEach(() => {
        const spy = jasmine.createSpyObj('TreeService', ['saveTree']);
        TestBed.configureTestingModule({
            providers: [
                TreeEffects,
                provideMockActions(() => actions$),
                {provide: TreeService, useValue: spy}
            ]
        });
        effects = TestBed.inject(TreeEffects);
        treeService = TestBed.inject(TreeService) as jasmine.SpyObj<TreeService>;
    });

    it('should dispatch saveTreeSuccess when saveTreeRequest is successful', () => {
        const tree: TreeNode[] = [{id: '1', name: 'Node 1'}];
        const action = saveTreeRequest({tree});
        const outcome = saveTreeSuccess({tree});

        actions$ = hot('-a', {a: action});
        const response = cold('-b|', {b: tree});
        treeService.saveTree.and.returnValue(response);

        const expected = cold('--c', {c: outcome});
        expect(effects.saveTree$).toBeObservable(expected);
    });

    it('should dispatch saveTreeFailure when saveTreeRequest fails', () => {
        const tree: TreeNode[] = [{id: '1', name: 'Node 1'}];
        const action = saveTreeRequest({tree});
        const error = new Error('Error saving tree');
        const outcome = saveTreeFailure({error});

        actions$ = hot('-a', {a: action});
        const response = cold('-#|', {}, error);
        treeService.saveTree.and.returnValue(response);

        const expected = cold('--c', {c: outcome});
        expect(effects.saveTree$).toBeObservable(expected);
    });
});
