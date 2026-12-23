<?php

namespace App\Controller;

use App\Catalog\Catalog;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class PageController extends AbstractController
{
    public function __construct(private readonly Catalog $catalog)
    {
    }

    #[Route('/', name: 'home', methods: ['GET'])]
    public function home(): Response
    {
        return $this->render('home/index.html.twig', [
            'lines' => $this->catalog->lines(),
            'products' => $this->catalog->products(),
            'destinations' => $this->catalog->destinations(),
        ]);
    }

    #[Route('/cases/{slug}', name: 'product', requirements: ['slug' => '[a-z-]+'], methods: ['GET'])]
    public function product(string $slug): Response
    {
        $product = $this->catalog->product($slug) ?? throw $this->createNotFoundException('Unknown case.');

        return $this->render('product/show.html.twig', [
            'product' => $product,
            'others' => array_slice(array_values(array_filter(
                $this->catalog->products(),
                static fn (array $p): bool => $p['slug'] !== $slug,
            )), 0, 3),
        ]);
    }
}
