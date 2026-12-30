// Portfolio project pages (imaging.html, tracing.html, ...): the image lightbox.

const modal = document.getElementById('imageModal');
const modalImg = document.getElementById('modalImage');
const navigation = document.querySelector('.navigation');

// Lightbox carousel: the ‹ › arrows (or ← →) step through every image in the project's
// content, wrapping round at the ends. Clicking one opens it.
const carouselImgs = Array.from(document.querySelectorAll('.pj img'));
let carouselIndex = 0;
const modalContent = modal.querySelector('.modal-content');
['prev', 'next'].forEach(dir => {
    const btn = document.createElement('button');
    btn.className = 'modal-arrow modal-' + dir;
    btn.setAttribute('aria-label', dir === 'prev' ? 'Previous image' : 'Next image');
    btn.textContent = dir === 'prev' ? '‹' : '›';
    btn.addEventListener('click', e => { e.stopPropagation(); stepCarousel(dir === 'prev' ? -1 : 1); });
    modalContent.appendChild(btn);
});
modal.classList.toggle('single', carouselImgs.length < 2);
carouselImgs.forEach((img, i) => img.addEventListener('click', () => {
    carouselIndex = i;
    modalImg.src = img.src;
    modal.classList.add('active');
    navigation.classList.add('dimmed');
}));
function stepCarousel(by) {
    if (carouselImgs.length < 2) return;
    carouselIndex = (carouselIndex + by + carouselImgs.length) % carouselImgs.length;
    modalImg.src = carouselImgs[carouselIndex].src;
}

// Lightbox: click the backdrop (anywhere off the image and arrows) or press Escape
function closeModal() {
    modal.classList.remove('active');
    navigation.classList.remove('dimmed');
}
modal.addEventListener('click', e => {
    if (e.target === modal || e.target === modalContent) closeModal();
});
document.addEventListener('keydown', e => {
    if (!modal.classList.contains('active')) return;
    if (e.key === 'Escape') closeModal();
    else if (e.key === 'ArrowLeft') stepCarousel(-1);
    else if (e.key === 'ArrowRight') stepCarousel(1);
});
