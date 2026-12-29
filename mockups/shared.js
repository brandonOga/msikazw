// Adds the site nav above the hero and the ticker below it.
document.body.insertAdjacentHTML('afterbegin',`<nav class="nav" aria-label="Main"><a class="logo" href="#"><img src="../src/assets/logo/msika-logo-full-color.svg" alt="Msika"></a><a class="on" href="#">Home</a><a href="#">Browse Products</a><a href="#">Shops</a><a href="#">Categories</a><div class="sp"></div><a class="btn" href="#">Log In</a><a class="btn g" href="#">Sign Up</a></nav>`);
const items=['Shop Local Products','Pay with EcoCash','Verified Sellers Only','Same-Day InDrive Delivery','Made in Zimbabwe'];
document.body.insertAdjacentHTML('beforeend',`<div class="tick" aria-hidden="true"><div>${Array(8).fill(items).flat().map(x=>`<span>${x}</span>`).join('')}</div></div>`);
