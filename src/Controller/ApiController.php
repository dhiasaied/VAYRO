<?php

namespace App\Controller;

use App\Catalog\Catalog;
use App\Order\InvalidInput;
use App\Order\OrderDesk;
use App\Storage\JsonLog;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\UnsupportedMediaTypeHttpException;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api', name: 'api_')]
final class ApiController
{
    #[Route('/catalog', name: 'catalog', methods: ['GET'])]
    public function catalog(Catalog $catalog): JsonResponse
    {
        return new JsonResponse(['destinations' => $catalog->destinations()] + $catalog->all());
    }

    #[Route('/orders', name: 'orders', methods: ['POST'])]
    public function order(Request $request, OrderDesk $desk): JsonResponse
    {
        try {
            return new JsonResponse($desk->place($this->json($request)), 201);
        } catch (InvalidInput $e) {
            return new JsonResponse(['errors' => $e->errors], 422);
        }
    }

    #[Route('/messages', name: 'messages', methods: ['POST'])]
    public function message(Request $request, JsonLog $log): JsonResponse
    {
        $data = $this->json($request);
        $email = OrderDesk::text($data['email'] ?? null, 160);
        $message = OrderDesk::text($data['message'] ?? null, 2000);
        $errors = [];

        if (!filter_var($email, \FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Enter a valid email address.';
        }
        if (mb_strlen($message) < 10) {
            $errors['message'] = 'Tell us a little more, at least 10 characters.';
        }
        if ($errors) {
            return new JsonResponse(['errors' => $errors], 422);
        }

        $log->append('messages', ['email' => $email, 'message' => $message, 'at' => date(\DATE_ATOM)]);

        return new JsonResponse(['ok' => true], 201);
    }

    /**
     * Only accepts JSON bodies: browsers cannot send this content type
     * cross-site without a CORS preflight, which this application never allows.
     *
     * @return array<mixed>
     */
    private function json(Request $request): array
    {
        if ('json' !== $request->getContentTypeFormat()) {
            throw new UnsupportedMediaTypeHttpException('Send application/json.');
        }
        if (\strlen($request->getContent()) > 16384) {
            throw new BadRequestHttpException('Body too large.');
        }

        return $request->toArray();
    }
}
