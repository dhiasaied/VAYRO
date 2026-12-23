<?php

namespace App\Tests\Controller;

use App\Storage\JsonLog;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class PagesTest extends WebTestCase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = self::createClient();
        // Requests must never write to disk during tests.
        self::getContainer()->set(JsonLog::class, new class('') extends JsonLog {
            public function append(string $name, array $record): void
            {
            }
        });
    }

    public function testHomeListsEveryCaseAndDestination(): void
    {
        $crawler = $this->client->request('GET', '/');

        self::assertResponseIsSuccessful();
        self::assertResponseHeaderSame('X-Content-Type-Options', 'nosniff');
        self::assertCount(6, $crawler->filter('[data-track] .card'));
        self::assertCount(7, $crawler->filter('[data-city]'));
        self::assertCount(4, $crawler->filter('[data-detail]'));
        self::assertJson($crawler->filter('#catalog')->text());
    }

    public function testProductPages(): void
    {
        foreach (['meridian-cabin' => '€690', 'meridian-pair' => '€1,490', 'heritage-trunk' => '€1,180'] as $slug => $price) {
            $this->client->request('GET', '/cases/'.$slug);
            self::assertResponseIsSuccessful();
            self::assertSelectorTextContains('.price--large', $price);
        }
        $this->client->request('GET', '/cases/unknown');
        self::assertResponseStatusCodeSame(404);
    }

    public function testCatalogApi(): void
    {
        $this->client->request('GET', '/api/catalog');
        self::assertResponseIsSuccessful();
        $data = json_decode((string) $this->client->getResponse()->getContent(), true);
        self::assertArrayHasKey('km', $data['destinations'][1]);
    }

    public function testOrderApi(): void
    {
        $this->post('/api/orders', ['name' => 'Test Traveller', 'email' => 'traveller@example.com', 'items' => [['slug' => 'nocturne-cabin', 'finish' => 'ivory', 'quantity' => 1]]]);
        self::assertResponseStatusCodeSame(201);

        $this->post('/api/orders', ['name' => 'Test Traveller', 'email' => 'traveller@example.com', 'items' => []]);
        self::assertResponseStatusCodeSame(422);
    }

    public function testMessageApi(): void
    {
        $this->post('/api/messages', ['email' => 'traveller@example.com', 'message' => 'Two weeks in Tokyo.']);
        self::assertResponseStatusCodeSame(201);

        $this->post('/api/messages', ['email' => 'nope', 'message' => 'short']);
        self::assertResponseStatusCodeSame(422);
    }

    public function testFormEncodedPostsAreRefused(): void
    {
        $this->client->request('POST', '/api/orders', ['name' => 'x']);
        self::assertResponseStatusCodeSame(415);

        $this->client->request('POST', '/api/orders', server: ['CONTENT_TYPE' => 'application/json'], content: '{broken');
        self::assertResponseStatusCodeSame(400);
    }

    /** @param array<mixed> $data */
    private function post(string $url, array $data): void
    {
        $this->client->request('POST', $url, server: ['CONTENT_TYPE' => 'application/json'], content: json_encode($data, \JSON_THROW_ON_ERROR));
    }
}
