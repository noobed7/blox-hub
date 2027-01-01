This board is to keep track of open features/issues on the front-end:

Optional, but recommended: 
* [ ] https://angular.dev/ - intro to Angular
* [ ] https://rxjs.dev/guide/overview - observables
* [ ] https://ngrx.io/docs - NgRX the angular store - read about store/actions/reducer/effects

--- 
* [x] route /blog:
    * [x] verify models
    * [x] verify store is adequately set - actions, reducer, selector
    * [x] introduce  effects
    * [x] introduce service (http calls layer)
    * [x] set up proper testing for the above
* [x] introduce a new environment - local with no BE:
    * [x] introduce a http interceptor - when the above environment is activated use interceptor + mock ups to load the data

---
* pages
    * [x]  verify existing page tree :
        * [x] models
        * [x] store + effects
        * [x] interceptor mock up data
    * [ ] extend existing page tree to have a predefined types:
        * [x] contacts page -  imagine set of mandatory data
        * [x] contacts page - should have a form to fill up offices/stores/means of contacting physically with the owner; coordinates for google maps
        * [x] events page - should have a form to fill up events and a search/list functionality sort of way
        * [ ] blogs page - should enable blogs menu/have link to it
    * [ ] extend with SEO input

---
* comments
    * [x] side menu created
    * [x] models + store + interceptor mock up
    * [x] list first level comments only + appropriate level ident mark for sub comments
    * [x] has the option to reply directly to comments from that menu in a nice click -> popup -> submit way

---
* stats / dashboard - **VERY needed - graphics/charts**
    * [ ] side menu created
    * [ ] models + store +  interceptor mock up
    * [ ] be creative what might come in handy - imagine if you are the owner of a blog or an online store - what is the most valuable information
_(suggestions: views, visits, comments, traffic, insights)_  - a good source to get insight is to create free wordpress/google blog with your gmail account and just browse around

---
* feedback
   * [ ] side menu create
   * [ ] models + store +  interceptor mock up
   * [ ] this is where contact page would result in listing different people directly contacting the owner - so a good list view/table model

---
* plugins - wordpress inspired but I am open to suggestions
   * [ ] side menu create
    * [ ] antispam filtration - I don't know why it wouldn't be activated by default
    * [ ] ads - absolutely not in phase 1 but we can hard code it as listed
    * [ ] social media links - absolutely vital for every influencer 😆 🧥 🔆 
   
---
* settings
   * [ ] side menu create
   * [ ] models + store +  interceptor mock up
   * [ ] form to upload:
       * [ ] site icon
       * [ ] site title
       * [ ] tags
       * [ ] to specify languages to be used for the site (should support multiple)
       * [ ] timezone
       * [ ] search results per page
       * [ ] date time formats
       * [ ] email me - toggles for `anyone posts a comment`, `a comment is marked as spam`, `someone likes`, `before comment appears author should approve manually`, `comment author should have a previously approved comment`

---
* media
    * [x] side menu created
    * [x] models + store + interceptor mock up
    * [x] simple visualisation of multiple pictures/videos as a matrix result - check wordpress
   
